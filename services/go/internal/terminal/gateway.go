// Package terminal is a bounded portfolio-terminal bridge, never a generic SSH proxy.
package terminal

import (
	"context"
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"errors"
	"io"
	"net"
	"net/http"
	"net/netip"
	"net/url"
	"strings"
	"sync"
	"sync/atomic"
	"time"

	"github.com/coder/websocket"
	"golang.org/x/crypto/ssh"
)

const (
	MaxSessions  = 3
	PerSource    = 2
	InputMessage = 8192
	CommandBytes = 4096
	TotalInput   = 128 << 10
	TotalOutput  = 1 << 20
	QueueBytes   = 64 << 10
)
const cookieName = "bdb_terminal"

type Config struct {
	Enabled                  bool
	Origin, Backend, HostKey string
	Source                   func(*http.Request) (string, bool)
	Documents                map[string]string // public identifier -> approved canonical route
	Log                      func(Event)
}
type Event struct {
	Source  string `json:"source"`
	Session string `json:"session"`
	Kind    string `json:"kind"`
	Command string `json:"command,omitempty"`
	Outcome string `json:"outcome,omitempty"`
}
type reservation struct {
	browser, source string
	expires         time.Time
}
type bucket struct {
	start time.Time
	n     int
}
type Gateway struct {
	cookieKey     [32]byte
	closed        atomic.Bool
	cancels       map[string]context.CancelFunc
	cfg           Config
	mu            sync.Mutex
	tickets       map[string]reservation
	active        map[string]reservation
	rates         map[string]bucket
	attempts      bucket
	handshakes    chan struct{}
	pin           ssh.PublicKey
	proxy         map[string]reservation
	proxyRates    map[string]bucket
	proxyAttempts bucket
}

func New(cfg Config) (*Gateway, error) {
	u, e := url.Parse(cfg.Origin)
	if e != nil || u.Host == "" || u.User != nil || u.Path != "" || u.RawQuery != "" || u.Fragment != "" || (u.Scheme != "https" && !(u.Scheme == "http" && (u.Hostname() == "127.0.0.1" || u.Hostname() == "localhost"))) {
		return nil, errors.New("invalid exact terminal origin")
	}
	g := &Gateway{cancels: map[string]context.CancelFunc{}, proxy: map[string]reservation{}, proxyRates: map[string]bucket{}, cfg: cfg, tickets: map[string]reservation{}, active: map[string]reservation{}, rates: map[string]bucket{}, handshakes: make(chan struct{}, 8)}
	if _, err := rand.Read(g.cookieKey[:]); err != nil {
		return nil, errors.New("random source unavailable")
	}
	if cfg.Enabled {
		host, port, e := net.SplitHostPort(cfg.Backend)
		ip, er := netip.ParseAddr(host)
		if e != nil || er != nil || port != "2222" || !ip.IsPrivate() || cfg.Source == nil {
			return nil, errors.New("fixed private Cowrie address and trusted source required")
		}
		g.pin, _, _, _, e = ssh.ParseAuthorizedKey([]byte(cfg.HostKey))
		if e != nil || g.pin.Type() != ssh.KeyAlgoED25519 {
			return nil, errors.New("dedicated ed25519 host pin required")
		}
	}
	for id, path := range cfg.Documents {
		if !identifier(id) || !safeRoute(path) {
			return nil, errors.New("invalid public document manifest")
		}
	}
	return g, nil
}
func identifier(s string) bool {
	if len(s) == 0 || len(s) > 120 {
		return false
	}
	for _, c := range s {
		if !(c >= 'a' && c <= 'z' || c >= '0' && c <= '9' || c == '-' || c == '/' || c == '_') {
			return false
		}
	}
	return true
}
func safeRoute(s string) bool {
	return strings.HasPrefix(s, "/") && !strings.HasPrefix(s, "//") && !strings.HasPrefix(s, "/builder") && !strings.HasPrefix(s, "/api") && !strings.ContainsAny(s, "?#\\\r\n") && s != "/"
}
func randomID() string {
	b := make([]byte, 24)
	if _, err := rand.Read(b); err != nil {
		panic("random source unavailable")
	}
	return base64.RawURLEncoding.EncodeToString(b)
}
func (g *Gateway) log(id, kind, command, outcome string) {
	if g.cfg.Log != nil {
		g.cfg.Log(Event{"portfolio_terminal", id, kind, Redact(command), outcome})
	}
}
func (g *Gateway) noStore(w http.ResponseWriter) {
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("CDN-Cache-Control", "no-store")
	w.Header().Set("Cloudflare-CDN-Cache-Control", "no-store")
	w.Header().Set("X-Content-Type-Options", "nosniff")
}
func (g *Gateway) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	g.noStore(w)
	if r.URL.Path == "/healthz" {
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]any{"ready": g.cfg.Enabled && !g.closed.Load(), "version": 1})
		return
	}
	if r.Header.Get("Origin") != g.cfg.Origin {
		http.Error(w, "origin denied", 403)
		return
	}
	if !g.cfg.Enabled || g.closed.Load() {
		http.Error(w, "terminal unavailable", 503)
		return
	}
	source, ok := g.cfg.Source(r)
	if !ok || len(source) > 64 {
		http.Error(w, "source unavailable", 503)
		return
	}
	if r.URL.RawQuery != "" {
		http.Error(w, "query denied", 400)
		return
	}
	if r.URL.Path == "/api/terminal/proxy-admit" {
		g.proxyAdmit(w, r, source)
		return
	}
	if r.URL.Path != "/api/terminal/ticket.json" && r.URL.Path != "/api/terminal/ws" {
		http.NotFound(w, r)
		return
	}
	g.mu.Lock()
	claim, exists := g.proxy[r.Header.Get("X-Bdb-Admission")]
	delete(g.proxy, r.Header.Get("X-Bdb-Admission"))
	g.mu.Unlock()
	if !exists || claim.source != source || time.Now().After(claim.expires) {
		http.Error(w, "proxy admission required", 403)
		return
	}
	switch r.URL.Path {
	case "/api/terminal/ticket.json":
		g.ticket(w, r, source)
	case "/api/terminal/ws":
		g.connect(w, r, source)
	default:
		http.NotFound(w, r)
	}
}

// Called only by the reverse proxy's forward_auth, never a public route.
func (g *Gateway) proxyAdmit(w http.ResponseWriter, r *http.Request, source string) {
	if r.Method != "GET" {
		http.Error(w, "GET required", 405)
		return
	}
	g.mu.Lock()
	defer g.mu.Unlock()
	now := time.Now()
	for k, v := range g.proxy {
		if now.After(v.expires) {
			delete(g.proxy, k)
		}
	}
	for k, v := range g.proxyRates {
		if now.Sub(v.start) > time.Minute {
			delete(g.proxyRates, k)
		}
	}
	b, known := g.proxyRates[source]
	if now.Sub(b.start) > time.Minute {
		b = bucket{start: now}
	}
	if now.Sub(g.proxyAttempts.start) > time.Minute {
		g.proxyAttempts = bucket{start: now}
	}
	if len(g.proxy) >= 8 || len(g.proxyRates) >= 128 && !known || b.n >= 6 || g.proxyAttempts.n >= 12 {
		http.Error(w, "terminal busy", 429)
		return
	}
	b.n++
	g.proxyAttempts.n++
	g.proxyRates[source] = b
	token := randomID()
	g.proxy[token] = reservation{source: source, expires: now.Add(3 * time.Second)}
	w.Header().Set("X-Bdb-Admission", token)
	w.WriteHeader(200)
}
func (g *Gateway) counts(browser, source string) (int, int, int) {
	n, b, s := len(g.active)+len(g.tickets), 0, 0
	for _, m := range []map[string]reservation{g.active, g.tickets} {
		for _, v := range m {
			if v.browser == browser {
				b++
			}
			if v.source == source {
				s++
			}
		}
	}
	return n, b, s
}
func (g *Gateway) purge(now time.Time) {
	for k, v := range g.tickets {
		if now.After(v.expires) {
			delete(g.tickets, k)
		}
	}
	for k, v := range g.rates {
		if now.Sub(v.start) > time.Minute {
			delete(g.rates, k)
		}
	}
}
func (g *Gateway) rate(source string, now time.Time) bool {
	b, known := g.rates[source]
	if now.Sub(b.start) >= time.Minute {
		b = bucket{start: now}
	}
	if now.Sub(g.attempts.start) >= time.Minute {
		g.attempts = bucket{start: now}
	}
	if len(g.rates) >= 128 && !known || b.n >= 3 || g.attempts.n >= 6 {
		return false
	}
	b.n++
	g.attempts.n++
	g.rates[source] = b
	return true
}
func (g *Gateway) ticket(w http.ResponseWriter, r *http.Request, source string) {
	if r.Method != "POST" || r.ContentLength != 0 {
		http.Error(w, "empty POST required", 405)
		return
	}
	browser := ""
	if c, e := r.Cookie(cookieName); e == nil && g.validBrowser(c.Value) {
		browser = c.Value
	}
	if browser == "" {
		browser = g.browserCookie(randomID())
		http.SetCookie(w, &http.Cookie{Name: cookieName, Value: browser, Path: "/api/terminal/", HttpOnly: true, Secure: strings.HasPrefix(g.cfg.Origin, "https:"), SameSite: http.SameSiteStrictMode})
	}
	g.mu.Lock()
	defer g.mu.Unlock()
	now := time.Now()
	if g.closed.Load() {
		http.Error(w, "terminal unavailable", 503)
		return
	}
	g.purge(now)
	n, b, s := g.counts(browser, source)
	if n >= MaxSessions || b >= PerSource || s >= PerSource || !g.rate(source, now) {
		http.Error(w, "terminal busy", 429)
		return
	}
	token := randomID()
	g.tickets[token] = reservation{browser, source, now.Add(20 * time.Second)}
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(map[string]any{"version": 1, "ticket": token, "expiresIn": 20})
}

type message struct {
	Type   string `json:"type"`
	Ticket string `json:"ticket,omitempty"`
	Data   string `json:"data,omitempty"`
	Cols   int    `json:"cols,omitempty"`
	Rows   int    `json:"rows,omitempty"`
	Seq    int    `json:"seq,omitempty"`
}
type control struct {
	Version int      `json:"version"`
	Type    string   `json:"type"`
	Seq     int      `json:"seq"`
	Name    string   `json:"name,omitempty"`
	Args    []string `json:"args,omitempty"`
	Text    string   `json:"text,omitempty"`
	Outcome string   `json:"outcome,omitempty"`
}

func decode(data []byte, v any) error {
	d := json.NewDecoder(strings.NewReader(string(data)))
	d.DisallowUnknownFields()
	if e := d.Decode(v); e != nil {
		return e
	}
	if d.Decode(new(any)) != io.EOF {
		return errors.New("extra data")
	}
	return nil
}
func (g *Gateway) connect(w http.ResponseWriter, r *http.Request, source string) {
	if r.Method != "GET" {
		http.Error(w, "GET required", 405)
		return
	}
	select {
	case g.handshakes <- struct{}{}:
	default:
		http.Error(w, "terminal busy", 429)
		return
	}
	defer func() { <-g.handshakes }()
	ws, err := websocket.Accept(w, r, &websocket.AcceptOptions{CompressionMode: websocket.CompressionDisabled})
	if err != nil {
		return
	}
	defer ws.CloseNow()
	ws.SetReadLimit(InputMessage)
	authCtx, cancel := context.WithTimeout(r.Context(), 3*time.Second)
	kind, data, err := ws.Read(authCtx)
	cancel()
	var auth message
	if err != nil || kind != websocket.MessageText || decode(data, &auth) != nil || auth.Type != "auth" || len(auth.Ticket) != 32 || auth.Data != "" || auth.Cols != 0 || auth.Rows != 0 || auth.Seq != 0 {
		return
	}
	c, e := r.Cookie(cookieName)
	if e != nil || !g.validBrowser(c.Value) {
		return
	}
	g.mu.Lock()
	g.purge(time.Now())
	claim, exists := g.tickets[auth.Ticket]
	valid := !g.closed.Load() && exists && claim.browser == c.Value && claim.source == source
	if valid {
		delete(g.tickets, auth.Ticket)
		g.active[auth.Ticket] = claim
	}
	g.mu.Unlock()
	if !valid {
		return
	}
	id := randomID()
	defer func() { g.mu.Lock(); delete(g.active, auth.Ticket); g.mu.Unlock(); g.log(id, "closed", "", "") }()
	g.log(id, "accepted", "", "")
	ctx, stop := context.WithTimeout(r.Context(), 10*time.Minute)
	defer stop()
	g.mu.Lock()
	if g.closed.Load() {
		g.mu.Unlock()
		return
	}
	g.cancels[id] = stop
	g.mu.Unlock()
	defer func() { g.mu.Lock(); delete(g.cancels, id); g.mu.Unlock() }()
	transport, err := g.dial(ctx)
	if err != nil {
		g.log(id, "backend_unavailable", "", "")
		return
	}
	defer transport.Close()
	go func() { <-ctx.Done(); _ = transport.Close() }()
	ch, requests, err := transport.OpenChannel("session", nil)
	if err != nil {
		return
	}
	defer ch.Close()
	ok, err := ch.SendRequest("portfolio-init-v1", true, []byte(id))
	if err != nil || !ok {
		return
	}
	// No client-selected environment, exec, forwarding, subsystem or destination.
	pty := struct {
		Term                      string
		Cols, Rows, Width, Height uint32
		Modes                     string
	}{"xterm-256color", 80, 24, 0, 0, "\x00"}
	if ok, err = ch.SendRequest("pty-req", true, ssh.Marshal(pty)); err != nil || !ok {
		return
	}
	q := newQueue()
	defer q.close()
	go func() {
		for {
			payload, ok := q.take(ctx)
			if !ok {
				return
			}
			wc, done := context.WithTimeout(ctx, 2*time.Second)
			e := ws.Write(wc, websocket.MessageText, payload)
			done()
			if e != nil {
				stop()
				return
			}
		}
	}()
	ack := make(chan message, 1)
	activity := make(chan struct{}, 1)
	go func() { defer stop(); g.controls(ctx, ch, requests, q, ack, id) }()
	go func() {
		defer stop()
		buf := make([]byte, 4096)
		total := 0
		for {
			n, e := ch.Read(buf)
			if n > 0 {
				total += n
				if total > TotalOutput {
					g.log(id, "output_limit", "", "")
					return
				}
				if !q.send(map[string]any{"type": "output", "data": base64.StdEncoding.EncodeToString(buf[:n])}) {
					return
				}
			}
			if e != nil {
				return
			}
		}
	}()
	if ok, err = ch.SendRequest("shell", true, nil); err != nil || !ok {
		return
	}
	go func() {
		timer := time.NewTimer(120 * time.Second)
		defer timer.Stop()
		for {
			select {
			case <-ctx.Done():
				return
			case <-activity:
				if !timer.Stop() {
					select {
					case <-timer.C:
					default:
					}
				}
				timer.Reset(120 * time.Second)
			case <-timer.C:
				g.log(id, "idle_timeout", "", "")
				stop()
				return
			}
		}
	}()
	// Closing on cancellation interrupts reads and the SSH handshake/stream.
	_ = transport.raw.SetDeadline(time.Time{})
	go func() { <-ctx.Done(); _ = ws.CloseNow() }()
	total, resizes := 0, bucket{start: time.Now()}
	for {
		kind, data, err = ws.Read(ctx)
		if err != nil {
			return
		}
		if kind != websocket.MessageText {
			return
		}
		var m message
		if decode(data, &m) != nil || m.Ticket != "" {
			return
		}
		switch m.Type {
		case "input":
			if m.Cols != 0 || m.Rows != 0 || m.Seq != 0 || len(m.Data) > InputMessage {
				return
			}
			total += len(m.Data)
			if total > TotalInput {
				g.log(id, "input_limit", "", "")
				return
			}
			select {
			case activity <- struct{}{}:
			default:
			}
			if _, err = io.WriteString(ch, m.Data); err != nil {
				return
			}
		case "resize":
			if m.Data != "" || m.Seq != 0 || m.Cols < 20 || m.Cols > 240 || m.Rows < 5 || m.Rows > 100 {
				return
			}
			if time.Since(resizes.start) > time.Second {
				resizes = bucket{start: time.Now()}
			}
			resizes.n++
			if resizes.n > 10 {
				return
			}
			_, err = ch.SendRequest("window-change", false, ssh.Marshal(struct{ Cols, Rows, Width, Height uint32 }{uint32(m.Cols), uint32(m.Rows), 0, 0}))
			if err != nil {
				return
			}
		case "ack":
			if m.Cols != 0 || m.Rows != 0 || len(m.Data) > 8192 || m.Seq < 1 {
				return
			}
			select {
			case ack <- m:
			default:
				return
			}
		default:
			return
		}
	}
}

type sshTransport struct {
	ssh.Conn
	raw net.Conn
}

func (g *Gateway) dial(ctx context.Context) (*sshTransport, error) {
	nc, e := (&net.Dialer{Timeout: 2 * time.Second}).DialContext(ctx, "tcp", g.cfg.Backend)
	if e != nil {
		return nil, e
	}
	_ = nc.SetDeadline(time.Now().Add(3 * time.Second))
	client, channels, reqs, e := ssh.NewClientConn(nc, g.cfg.Backend, &ssh.ClientConfig{User: "visitor", Auth: []ssh.AuthMethod{ssh.Password("portfolio-demo-only")}, HostKeyCallback: ssh.FixedHostKey(g.pin), Timeout: 2 * time.Second})
	if e != nil {
		_ = nc.Close()
		return nil, e
	}
	go func() {
		for r := range reqs {
			if r.WantReply {
				_ = r.Reply(false, nil)
			}
		}
	}()
	go func() {
		for c := range channels {
			_ = c.Reject(ssh.Prohibited, "no inbound channels")
		}
	}()
	return &sshTransport{client, nc}, nil
}
func (g *Gateway) controls(ctx context.Context, ch ssh.Channel, requests <-chan *ssh.Request, q *outputQueue, ack <-chan message, id string) {
	ready, last, events := false, 0, 0
	for {
		select {
		case <-ctx.Done():
			return
		case req, open := <-requests:
			if !open {
				return
			}
			var c control
			if req.Type != "portfolio-v1" || len(req.Payload) > 8192 || decode(req.Payload, &c) != nil || c.Version != 1 {
				_ = req.Reply(false, nil)
				_ = ch.Close()
				return
			}
			events++
			if events > 768 {
				_ = ch.Close()
				return
			}
			switch c.Type {
			case "ready":
				if ready || c.Seq != 0 || c.Name != "" || c.Text != "" || len(c.Args) > 0 {
					_ = ch.Close()
					return
				}
				ready = true
				if !q.send(map[string]any{"type": "ready", "version": 1}) {
					return
				}
			case "command":
				if !ready || c.Seq != last+1 || len(c.Text) > CommandBytes || c.Name != "" || len(c.Args) > 0 {
					return
				}
				last = c.Seq
				g.log(id, "command", c.Text, "unknown")
			case "complete":
				if !ready || c.Seq != last || !(c.Outcome == "success" || c.Outcome == "failure" || c.Outcome == "unknown") || c.Text != "" {
					return
				}
				g.log(id, "complete", "", c.Outcome)
			case "action":
				if !ready || c.Seq != last || !g.validAction(c.Name, c.Args) || c.Text != "" {
					_ = req.Reply(false, nil)
					return
				}
				if !q.send(map[string]any{"type": "action", "seq": c.Seq, "name": c.Name, "args": c.Args}) {
					return
				}
				select {
				case a := <-ack:
					if a.Seq != c.Seq {
						return
					}
					result, _ := json.Marshal(map[string]any{"seq": a.Seq, "text": cleanText(a.Data, 8192), "outcome": "unknown"})
					ok, err := ch.SendRequest("portfolio-result-v1", true, result)
					if err != nil || !ok {
						return
					}
				case <-time.After(2 * time.Second):
					_ = req.Reply(false, nil)
					return
				case <-ctx.Done():
					return
				}
				g.log(id, "portfolio_action", c.Name, "unknown")
				continue
			default:
				_ = req.Reply(false, nil)
				_ = ch.Close()
				return
			}
			if req.WantReply {
				_ = req.Reply(true, nil)
			}
		}
	}
}
func (g *Gateway) validAction(name string, args []string) bool {
	if len(args) > 2 {
		return false
	}
	for _, s := range args {
		if len(s) > 120 || strings.ContainsAny(s, "\x00\x1b\r\n") {
			return false
		}
	}
	switch name {
	case "projects", "writing", "contact", "page", "home", "neofetch", "about", "boot", "visitor", "clear", "reset", "zoom", "close":
		return len(args) == 0
	case "open":
		return len(args) == 1 && g.cfg.Documents[args[0]] != ""
	case "split":
		return len(args) <= 1 && (len(args) == 0 || args[0] == "h" || args[0] == "v")
	case "focus":
		return len(args) == 1 && (args[0] == "next" || args[0] == "previous" || args[0] == "1" || args[0] == "2" || args[0] == "3" || args[0] == "4")
	case "window":
		return len(args) == 1 && (args[0] == "new" || args[0] == "next" || args[0] == "previous")
	case "labs":
		return len(args) == 0 || len(args) == 1 && (args[0] == "open" || args[0] == "projects") || len(args) == 2 && args[0] == "open" && identifier(args[1]) && !strings.Contains(args[1], "/")
	}
	return false
}

// Close admission first, then cancel every owned backend without affecting the website.
func (g *Gateway) Close() {
	g.closed.Store(true)
	g.mu.Lock()
	list := make([]context.CancelFunc, 0, len(g.cancels))
	for _, cancel := range g.cancels {
		list = append(list, cancel)
	}
	g.tickets = map[string]reservation{}
	g.proxy = map[string]reservation{}
	g.mu.Unlock()
	for _, cancel := range list {
		cancel()
	}
}

func (g *Gateway) browserCookie(nonce string) string {
	mac := hmac.New(sha256.New, g.cookieKey[:])
	mac.Write([]byte(nonce))
	return nonce + "." + base64.RawURLEncoding.EncodeToString(mac.Sum(nil))
}
func (g *Gateway) validBrowser(value string) bool {
	if len(value) != 76 || value[32] != '.' {
		return false
	}
	return hmac.Equal([]byte(g.browserCookie(value[:32])), []byte(value))
}
