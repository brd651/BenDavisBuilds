package visitor

import (
	"context"
	"encoding/json"
	"net/http/httptest"
	"net/netip"
	"strings"
	"testing"
	"time"
)

func request(t *testing.T, h *Handler, peer, forwarded string) Response {
	t.Helper()
	r := httptest.NewRequest("GET", "/api/visitor-context", nil)
	r.RemoteAddr = peer
	r.Header.Set("X-Forwarded-For", forwarded)
	r.Header.Set("X-Real-IP", "9.9.9.9")
	w := httptest.NewRecorder()
	h.ServeHTTP(w, r)
	if w.Code != 200 {
		t.Fatalf("status %d", w.Code)
	}
	for _, header := range []string{"Cache-Control", "CDN-Cache-Control", "Cloudflare-CDN-Cache-Control"} {
		if w.Header().Get(header) != "no-store" {
			t.Fatal("personalized result may be cached")
		}
	}
	var result Response
	if err := json.Unmarshal(w.Body.Bytes(), &result); err != nil {
		t.Fatal(err)
	}
	return result
}
func TestAddressTrust(t *testing.T) {
	trusted := []netip.Prefix{netip.MustParsePrefix("127.0.0.0/8"), netip.MustParsePrefix("192.0.2.0/24")}
	for _, tc := range []struct {
		name, mode, peer, header, want string
		hops                           int
	}{
		{name: "disabled", peer: "8.8.8.8:5000"},
		{name: "direct actual peer ignores forged headers", mode: "direct", peer: "8.8.8.8:5000", header: "1.1.1.1", want: "8.8.8.8"},
		{name: "ipv6", mode: "direct", peer: "[2606:4700:4700::1111]:5000", want: "2606:4700:4700::1111"},
		{name: "mapped ipv4", mode: "direct", peer: "[::ffff:8.8.8.8]:5000", want: "8.8.8.8"},
		{name: "loopback unavailable", mode: "direct", peer: "127.0.0.1:5000"},
		{name: "private unavailable", mode: "direct", peer: "10.0.0.1:5000"},
		{name: "carrier nat unavailable", mode: "direct", peer: "100.64.1.1:5000"},
		{name: "documentation unavailable", mode: "direct", peer: "203.0.113.4:5000"},
		{name: "documentation ipv6", mode: "direct", peer: "[2001:db8::1]:5000"},
		{name: "untrusted direct peer cannot forge", mode: "forwarded", peer: "8.8.8.8:5000", header: "1.1.1.1", hops: 1},
		{name: "single reviewed proxy", mode: "forwarded", peer: "127.0.0.1:5000", header: "8.8.8.8", hops: 1, want: "8.8.8.8"},
		{name: "two reviewed proxies", mode: "forwarded", peer: "127.0.0.1:5000", header: "8.8.8.8, 192.0.2.10", hops: 2, want: "8.8.8.8"},
		{name: "incomplete proxy config", mode: "forwarded", peer: "127.0.0.1:5000", header: "8.8.8.8, 192.0.2.10", hops: 1},
		{name: "unexpected forwarded prefix", mode: "forwarded", peer: "127.0.0.1:5000", header: "9.9.9.9, 8.8.8.8, 192.0.2.10", hops: 2},
		{name: "unverified intermediate", mode: "forwarded", peer: "127.0.0.1:5000", header: "8.8.8.8, 1.1.1.1", hops: 2},
		{name: "private candidate", mode: "forwarded", peer: "127.0.0.1:5000", header: "10.0.0.1", hops: 1},
		{name: "missing candidate", mode: "forwarded", peer: "127.0.0.1:5000", hops: 1},
		{name: "never show trusted proxy", mode: "forwarded", peer: "127.0.0.1:5000", header: "192.0.2.10", hops: 1},
	} {
		t.Run(tc.name, func(t *testing.T) {
			h, err := New(Config{Mode: tc.mode, TrustedProxies: trusted, ProxyHops: tc.hops})
			if err != nil {
				t.Fatal(err)
			}
			got := request(t, h, tc.peer, tc.header)
			if tc.want == "" {
				if got.IP != nil || got.Status != "unavailable" {
					t.Fatal("unreliable address exposed")
				}
			} else if got.IP == nil || *got.IP != tc.want || got.Status != "partial" {
				t.Fatalf("wrong peer: %+v", got)
			}
		})
	}
}

type locatorFunc func(context.Context, netip.Addr) (Location, error)

func (f locatorFunc) Lookup(ctx context.Context, ip netip.Addr) (Location, error) { return f(ctx, ip) }
func TestLocationAndLookupBound(t *testing.T) {
	h, _ := New(Config{Mode: "direct", Locator: locatorFunc(func(context.Context, netip.Addr) (Location, error) {
		return Location{City: "Town\x1b\n", Country: "Country"}, nil
	})})
	got := request(t, h, "8.8.8.8:5000", "")
	if got.City == nil || *got.City != "Town" || got.Region != nil || got.Country == nil || !got.Approximate || got.Status != "available" {
		t.Fatalf("incorrect location: %+v", got)
	}
	h, _ = New(Config{Mode: "direct", LookupTimeout: 10 * time.Millisecond, Locator: locatorFunc(func(ctx context.Context, _ netip.Addr) (Location, error) { <-ctx.Done(); return Location{}, ctx.Err() })})
	start := time.Now()
	got = request(t, h, "8.8.8.8:5000", "")
	if time.Since(start) > time.Second || got.IP == nil || got.City != nil || got.Status != "partial" {
		t.Fatal("optional geolocation held response hostage")
	}
}
func TestNoQueryNoMutationAndSchema(t *testing.T) {
	h, _ := New(Config{})
	for _, tc := range []struct {
		method, path string
		want         int
	}{{"POST", "/api/visitor-context", 405}, {"GET", "/api/visitor-context?ip=8.8.8.8", 400}} {
		w := httptest.NewRecorder()
		h.ServeHTTP(w, httptest.NewRequest(tc.method, tc.path, strings.NewReader("ignored")))
		if w.Code != tc.want || w.Header().Get("Cache-Control") != "no-store" {
			t.Fatal("unsafe endpoint behavior")
		}
	}
	w := httptest.NewRecorder()
	h.ServeHTTP(w, httptest.NewRequest("GET", "/api/visitor-context", nil))
	var fields map[string]any
	_ = json.Unmarshal(w.Body.Bytes(), &fields)
	if len(fields) != 6 {
		t.Fatal("extra visitor fields")
	}
}
func TestConfigFailsClosed(t *testing.T) {
	for _, cfg := range []Config{{Mode: "guess"}, {Mode: "forwarded"}, {Mode: "forwarded", ProxyHops: 1}, {Mode: "forwarded", ProxyHops: 9, TrustedProxies: []netip.Prefix{netip.MustParsePrefix("127.0.0.0/8")}}} {
		if _, err := New(cfg); err == nil {
			t.Fatal("invalid trust config accepted")
		}
	}
	if _, err := FromEnv(func(key string) string {
		if key == "BDB_VISITOR_TRUSTED_PROXY_CIDRS" {
			return "not-a-cidr"
		}
		return ""
	}); err == nil {
		t.Fatal("invalid CIDR accepted")
	}
}

func TestUncooperativeLocatorCannotHoldResponse(t *testing.T) {
	release := make(chan struct{})
	defer close(release)
	h, _ := New(Config{Mode: "direct", LookupTimeout: 10 * time.Millisecond, Locator: locatorFunc(func(context.Context, netip.Addr) (Location, error) { <-release; return Location{}, nil })})
	start := time.Now()
	for i := 0; i < 6; i++ {
		got := request(t, h, "8.8.8.8:5000", "")
		if got.IP == nil || got.Status != "partial" {
			t.Fatal("IP lost on optional lookup timeout")
		}
	}
	if time.Since(start) > time.Second {
		t.Fatal("unbounded lookup time")
	}
	if len(h.geoSlots) != 4 {
		t.Fatal("optional lookup work is not bounded")
	}
}

func TestBroadProxyNetworksRejected(t *testing.T) {
	for _, cidr := range []string{"0.0.0.0/0", "::/0"} {
		if _, err := New(Config{Mode: "forwarded", ProxyHops: 1, TrustedProxies: []netip.Prefix{netip.MustParsePrefix(cidr)}}); err == nil {
			t.Fatal("broad proxy trust accepted")
		}
	}
}
