package terminal

import (
	"bufio"
	"context"
	"crypto/ed25519"
	"crypto/rand"
	"encoding/base64"
	"encoding/json"
	"github.com/coder/websocket"
	"golang.org/x/crypto/ssh"
	"io"
	"net"
	"net/http"
	"net/http/cookiejar"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"
	"time"
)

func key(t *testing.T) ssh.Signer {
	_, p, e := ed25519.GenerateKey(rand.Reader)
	if e != nil {
		t.Fatal(e)
	}
	s, e := ssh.NewSignerFromKey(p)
	if e != nil {
		t.Fatal(e)
	}
	return s
}
func newGateway(t *testing.T) *Gateway {
	pin := key(t)
	g, e := New(Config{Enabled: true, Origin: "http://127.0.0.1", Backend: "172.30.253.3:2222", HostKey: string(ssh.MarshalAuthorizedKey(pin.PublicKey())), Source: func(*http.Request) (string, bool) { return "8.8.4.4", true }, Documents: map[string]string{"projects": "/projects/"}})
	if e != nil {
		t.Fatal(e)
	}
	return g
}
func admit(t *testing.T, g *Gateway) string {
	r := httptest.NewRequest("GET", "/api/terminal/proxy-admit", nil)
	r.Header.Set("Origin", g.cfg.Origin)
	w := httptest.NewRecorder()
	g.ServeHTTP(w, r)
	if w.Code != 200 {
		t.Fatalf("admit %d", w.Code)
	}
	return w.Header().Get("X-Bdb-Admission")
}
func TestAdmissionOriginCapacityAndNoStore(t *testing.T) {
	g := newGateway(t)
	var cookie *http.Cookie
	for i := 0; i < 3; i++ {
		r := httptest.NewRequest("POST", "/api/terminal/ticket.json", nil)
		r.Header.Set("Origin", g.cfg.Origin)
		r.Header.Set("X-Bdb-Admission", admit(t, g))
		if cookie != nil {
			r.AddCookie(cookie)
		}
		w := httptest.NewRecorder()
		g.ServeHTTP(w, r)
		if i < 2 {
			if w.Code != 200 {
				t.Fatal(w.Code)
			}
			if cookie == nil {
				cookie = w.Result().Cookies()[0]
				if !cookie.HttpOnly || cookie.SameSite != http.SameSiteStrictMode {
					t.Fatal("cookie policy")
				}
			}
		} else if w.Code != 429 {
			t.Fatal("per-browser/source cap")
		}
		if w.Header().Get("Cache-Control") != "no-store" {
			t.Fatal("cache")
		}
	}
	r := httptest.NewRequest("POST", "/api/terminal/ticket.json", nil)
	r.Header.Set("Origin", "https://evil.invalid")
	w := httptest.NewRecorder()
	g.ServeHTTP(w, r)
	if w.Code != 403 {
		t.Fatal(w.Code)
	}
	r.Header.Set("Origin", g.cfg.Origin)
	w = httptest.NewRecorder()
	g.ServeHTTP(w, r)
	if w.Code != 403 {
		t.Fatal("must require trusted proxy admission")
	}
	g.cfg.Enabled = false
	w = httptest.NewRecorder()
	g.ServeHTTP(w, r)
	if w.Code != 503 {
		t.Fatal("disabled must fail closed")
	}
}
func TestProxyAdmissionBoundRateAndSingleUse(t *testing.T) {
	g := newGateway(t)
	for i := 0; i < 6; i++ {
		admit(t, g)
	}
	r := httptest.NewRequest("GET", "/api/terminal/proxy-admit", nil)
	r.Header.Set("Origin", g.cfg.Origin)
	w := httptest.NewRecorder()
	g.ServeHTTP(w, r)
	if w.Code != 429 {
		t.Fatal("source rate")
	}
	if len(g.proxy) > 8 || len(g.proxyRates) > 128 {
		t.Fatal("unbounded admission")
	}
}
func TestControlPolicyQueueRedaction(t *testing.T) {
	g := newGateway(t)
	if !g.validAction("labs", []string{"open", "published-slug"}) || g.validAction("labs", []string{"open", "https://bad"}) || !g.validAction("projects", nil) || g.validAction("browser", []string{"https://evil.invalid"}) || g.validAction("open", []string{"../../etc/passwd"}) || g.validAction("open", []string{"unknown"}) {
		t.Fatal("action policy")
	}
	for _, s := range []string{"echo token=TEST_SECRET_MARKER", "curl -H 'Authorization: Bearer TEST_SECRET_MARKER'", "echo -----BEGIN " + "PRIVATE KEY-----"} {
		if strings.Contains(Redact(s), "TEST_SECRET_MARKER") || Redact(s) != "[redacted]" {
			t.Fatal("secret redaction")
		}
	}
	if strings.Contains(Redact("echo \x1b[52mtest"), "\x1b") {
		t.Fatal("operator terminal controls")
	}
	q := newQueue()
	for i := 0; i < 100; i++ {
		if !q.send(map[string]string{"type": "output", "data": strings.Repeat("x", 4096)}) {
			break
		}
	}
	if q.bytes > QueueBytes || q.send(map[string]string{"data": strings.Repeat("x", QueueBytes)}) {
		t.Fatal("queue cap")
	}
	q.close()
	if q.send("after close") {
		t.Fatal("closed queue")
	}
}

// A disposable, local SSH protocol fixture, not Cowrie/container isolation evidence.
func sshFixture(t *testing.T, signer ssh.Signer) (string, func()) {
	l, e := net.Listen("tcp", "127.0.0.1:0")
	if e != nil {
		t.Fatal(e)
	}
	ctx, cancel := context.WithCancel(context.Background())
	var conns sync.Map
	go func() {
		for {
			nc, e := l.Accept()
			if e != nil {
				return
			}
			conns.Store(nc, true)
			go func() {
				defer nc.Close()
				defer conns.Delete(nc)
				conf := &ssh.ServerConfig{PasswordCallback: func(meta ssh.ConnMetadata, p []byte) (*ssh.Permissions, error) {
					if meta.User() != "visitor" || string(p) != "portfolio-demo-only" {
						return nil, io.EOF
					}
					return nil, nil
				}}
				conf.AddHostKey(signer)
				conn, channels, reqs, e := ssh.NewServerConn(nc, conf)
				if e != nil {
					return
				}
				defer conn.Close()
				go ssh.DiscardRequests(reqs)
				for incoming := range channels {
					if incoming.ChannelType() != "session" {
						incoming.Reject(ssh.Prohibited, "session only")
						continue
					}
					ch, reqs, e := incoming.Accept()
					if e != nil {
						return
					}
					go func() {
						seq := 0
						for req := range reqs {
							switch req.Type {
							case "portfolio-init-v1", "pty-req", "window-change":
								_ = req.Reply(true, nil)
							case "shell":
								_ = req.Reply(true, nil)
								b, _ := json.Marshal(control{Version: 1, Type: "ready", Seq: 0})
								_, _ = ch.SendRequest("portfolio-v1", false, b)
								_, _ = ch.Write([]byte("visitor@bendavis:~$ "))
								go func() {
									reader := bufio.NewReaderSize(ch, 8192)
									for {
										line, e := reader.ReadString('\r')
										if e != nil {
											return
										}
										seq++
										b, _ := json.Marshal(control{Version: 1, Type: "command", Seq: seq, Text: strings.TrimSuffix(line, "\r")})
										_, _ = ch.SendRequest("portfolio-v1", false, b)
										if line == "projects\r" {
											b, _ = json.Marshal(control{Version: 1, Type: "action", Seq: seq, Name: "projects"})
											_, _ = ch.SendRequest("portfolio-v1", false, b)
										} else {
											_, _ = ch.Write([]byte(line + "\nvisitor@bendavis:~$ "))
										}
									}
								}()
							case "portfolio-result-v1":
								_ = req.Reply(true, nil)
								_, _ = ch.Write([]byte("action complete\nvisitor@bendavis:~$ "))
							default:
								_ = req.Reply(false, nil)
							}
						}
					}()
				}
				select {
				case <-ctx.Done():
				default:
				}
			}()
		}
	}()
	return l.Addr().String(), func() { cancel(); l.Close(); conns.Range(func(k, v any) bool { k.(net.Conn).Close(); return true }) }
}
func TestRealSSHWebSocketReadyActionAndHostMismatch(t *testing.T) {
	for _, mismatch := range []bool{false, true} {
		t.Run(map[bool]string{false: "pinned", true: "mismatch"}[mismatch], func(t *testing.T) {
			g := newGateway(t)
			signer := key(t)
			address, closeSSH := sshFixture(t, signer)
			defer closeSSH()
			g.cfg.Backend = address // test-only transport injection; production constructor forbids this address.
			if !mismatch {
				g.pin = signer.PublicKey()
			}
			server := httptest.NewServer(g)
			defer server.Close()
			g.cfg.Origin = server.URL
			jar, _ := cookiejar.New(nil)
			client := &http.Client{Jar: jar}
			ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
			defer cancel()
			req, _ := http.NewRequest("POST", server.URL+"/api/terminal/ticket.json", nil)
			req.Header.Set("Origin", server.URL)
			req.Header.Set("X-Bdb-Admission", admit(t, g))
			response, e := client.Do(req)
			if e != nil {
				t.Fatal(e)
			}
			var ticket struct{ Ticket string }
			json.NewDecoder(response.Body).Decode(&ticket)
			response.Body.Close()
			headers := http.Header{"Origin": []string{server.URL}, "X-Bdb-Admission": []string{admit(t, g)}}
			ws, _, e := websocket.Dial(ctx, strings.Replace(server.URL, "http", "ws", 1)+"/api/terminal/ws", &websocket.DialOptions{HTTPClient: client, HTTPHeader: headers, CompressionMode: websocket.CompressionDisabled})
			if e != nil {
				t.Fatal(e)
			}
			defer ws.CloseNow()
			auth, _ := json.Marshal(message{Type: "auth", Ticket: ticket.Ticket})
			if e = ws.Write(ctx, websocket.MessageText, auth); e != nil {
				t.Fatal(e)
			}
			if mismatch {
				if _, _, e = ws.Read(ctx); e == nil {
					t.Fatal("changed key accepted")
				}
				return
			}
			ready := false
			for !ready {
				_, body, e := ws.Read(ctx)
				if e != nil {
					t.Fatal(e)
				}
				var m map[string]any
				json.Unmarshal(body, &m)
				ready = m["type"] == "ready"
			}
			b, _ := json.Marshal(message{Type: "input", Data: "projects\r"})
			ws.Write(ctx, websocket.MessageText, b)
			acted := false
			for !acted {
				_, body, e := ws.Read(ctx)
				if e != nil {
					t.Fatal(e)
				}
				var m map[string]any
				json.Unmarshal(body, &m)
				if m["type"] == "action" {
					if m["name"] != "projects" {
						t.Fatal(m)
					}
					ack, _ := json.Marshal(message{Type: "ack", Seq: int(m["seq"].(float64)), Data: "verified page"})
					ws.Write(ctx, websocket.MessageText, ack)
					acted = true
				}
			}
			for {
				_, body, e := ws.Read(ctx)
				if e != nil {
					t.Fatal(e)
				}
				var m map[string]any
				json.Unmarshal(body, &m)
				if m["type"] == "output" {
					raw, _ := base64.StdEncoding.DecodeString(m["data"].(string))
					if strings.Contains(string(raw), "action complete") {
						break
					}
				}
			}
			// Oversized encoded messages disconnect instead of buffering further input.
			ws.Write(ctx, websocket.MessageText, []byte(strings.Repeat("x", InputMessage+1)))
			if _, _, e = ws.Read(ctx); e == nil {
				t.Fatal("oversized message accepted")
			}
		})
	}
}

func TestCommandArgumentsNeverReachSink(t *testing.T) {
	if Redact("echo OPAQUE_VALUE_781264") != "echo" || Redact("OPAQUE_VALUE_781264") != "[unsupported]" {
		t.Fatal("argument retention")
	}
	g := newGateway(t)
	g.Close()
	r := httptest.NewRequest("POST", "/api/terminal/ticket.json", nil)
	r.Header.Set("Origin", g.cfg.Origin)
	w := httptest.NewRecorder()
	g.ServeHTTP(w, r)
	if w.Code != 503 {
		t.Fatal("shutdown admission")
	}
}

func TestGlobalCapacityAcrossBrowserSessionsAndCookieAuthenticity(t *testing.T) {
	g := newGateway(t)
	source := "8.8.8.8"
	g.cfg.Source = func(*http.Request) (string, bool) { return source, true }
	for i := 0; i < 4; i++ {
		if i == 2 {
			source = "8.8.4.4"
		}
		if i == 3 {
			source = "1.1.1.1"
		}
		r := httptest.NewRequest("POST", "/api/terminal/ticket.json", nil)
		r.Header.Set("Origin", g.cfg.Origin)
		r.Header.Set("X-Bdb-Admission", admit(t, g))
		w := httptest.NewRecorder()
		g.ServeHTTP(w, r)
		if i < 3 && w.Code != 200 || i == 3 && w.Code != 429 {
			t.Fatalf("global admission %d: %d", i, w.Code)
		}
	}
	if len(g.tickets) != 3 {
		t.Fatal("global cap")
	}
	valid := g.browserCookie(randomID())
	if !g.validBrowser(valid) || g.validBrowser(valid[:75]+"!") {
		t.Fatal("browser identifier must be server authenticated")
	}
}
