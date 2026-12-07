// Package visitor supplies ephemeral connection context. It stores no addresses.
package visitor

import (
	"context"
	"encoding/json"
	"errors"
	"net"
	"net/http"
	"net/netip"
	"strconv"
	"strings"
	"time"
	"unicode"
)

type Location struct{ City, Region, Country string }

// Locator adapters must honor ctx. No provider, database or credentials are assumed.
type Locator interface {
	Lookup(context.Context, netip.Addr) (Location, error)
}
type Config struct {
	Mode           string // disabled (default), direct, or forwarded
	TrustedProxies []netip.Prefix
	ProxyHops      int // trusted proxy count, including RemoteAddr; XFF = visitor + (ProxyHops-1) proxies
	Locator        Locator
	LookupTimeout  time.Duration
}
type Response struct {
	IP          *string `json:"ip"`
	City        *string `json:"city"`
	Region      *string `json:"region"`
	Country     *string `json:"country"`
	Approximate bool    `json:"approximate"`
	Status      string  `json:"status"`
}
type Handler struct {
	cfg      Config
	geoSlots chan struct{}
}

func New(cfg Config) (*Handler, error) {
	if cfg.Mode == "" {
		cfg.Mode = "disabled"
	}
	if cfg.Mode != "disabled" && cfg.Mode != "direct" && cfg.Mode != "forwarded" {
		return nil, errors.New("invalid visitor address mode")
	}
	for _, prefix := range cfg.TrustedProxies {
		if !prefix.IsValid() || prefix.Addr().Is4In6() || (prefix.Addr().Is4() && prefix.Bits() < 8) || (prefix.Addr().Is6() && prefix.Bits() < 16) {
			return nil, errors.New("visitor trusted CIDR is invalid or too broad")
		}
	}
	if cfg.Mode == "forwarded" && (len(cfg.TrustedProxies) == 0 || cfg.ProxyHops < 1 || cfg.ProxyHops > 8) {
		return nil, errors.New("forwarded mode requires trusted CIDRs and 1..8 explicit proxy hops")
	}
	if cfg.LookupTimeout <= 0 || cfg.LookupTimeout > 750*time.Millisecond {
		cfg.LookupTimeout = 750 * time.Millisecond
	}
	return &Handler{cfg: cfg, geoSlots: make(chan struct{}, 4)}, nil
}

// FromEnv fails closed rather than guessing Cloudflare/CDN ranges or header trust.
func FromEnv(getenv func(string) string) (*Handler, error) {
	cfg := Config{Mode: getenv("BDB_VISITOR_ADDRESS_MODE")}
	if value := getenv("BDB_VISITOR_PROXY_HOPS"); value != "" {
		n, err := strconv.Atoi(value)
		if err != nil {
			return nil, errors.New("invalid visitor proxy hop count")
		}
		cfg.ProxyHops = n
	}
	if value := getenv("BDB_VISITOR_TRUSTED_PROXY_CIDRS"); value != "" {
		for _, item := range strings.Split(value, ",") {
			p, err := netip.ParsePrefix(strings.TrimSpace(item))
			if err != nil {
				return nil, errors.New("invalid visitor trusted CIDR")
			}
			cfg.TrustedProxies = append(cfg.TrustedProxies, p)
		}
	}
	// A real location source must be supplied through a reviewed Locator adapter.
	if mode := getenv("BDB_VISITOR_GEO_PROVIDER"); mode != "" && mode != "none" {
		return nil, errors.New("visitor geolocation provider is not implemented")
	}
	return New(cfg)
}

var nonPublic = []netip.Prefix{
	netip.MustParsePrefix("0.0.0.0/8"), netip.MustParsePrefix("100.64.0.0/10"), netip.MustParsePrefix("192.0.0.0/24"), netip.MustParsePrefix("192.0.2.0/24"), netip.MustParsePrefix("198.18.0.0/15"), netip.MustParsePrefix("198.51.100.0/24"), netip.MustParsePrefix("203.0.113.0/24"), netip.MustParsePrefix("240.0.0.0/4"), netip.MustParsePrefix("2001:db8::/32"), netip.MustParsePrefix("2001::/23"),
}

func public(ip netip.Addr) bool {
	if !ip.IsValid() || ip.Zone() != "" {
		return false
	}
	ip = ip.Unmap()
	if !ip.IsGlobalUnicast() || ip.IsPrivate() || ip.IsLoopback() || ip.IsLinkLocalUnicast() {
		return false
	}
	if ip.Is6() && !netip.MustParsePrefix("2000::/3").Contains(ip) {
		return false
	}
	for _, p := range nonPublic {
		if p.Contains(ip) {
			return false
		}
	}
	return true
}
func (h *Handler) trusted(ip netip.Addr) bool {
	for _, p := range h.cfg.TrustedProxies {
		if p.Contains(ip.Unmap()) {
			return true
		}
	}
	return false
}

// PublicAddress reuses the exact configured trust policy; an unavailable address fails closed.
func (h *Handler) PublicAddress(r *http.Request) (string, bool) {
	ip, ok := h.address(r)
	if !ok {
		return "", false
	}
	return ip.String(), true
}

func (h *Handler) address(r *http.Request) (netip.Addr, bool) {
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		return netip.Addr{}, false
	}
	peer, err := netip.ParseAddr(host)
	if err != nil {
		return netip.Addr{}, false
	}
	peer = peer.Unmap()
	if h.cfg.Mode == "direct" {
		return peer, public(peer) && !h.trusted(peer)
	}
	if h.cfg.Mode != "forwarded" || !h.trusted(peer) {
		return netip.Addr{}, false
	}
	values := r.Header.Values("X-Forwarded-For")
	header := strings.Join(values, ",")
	if len(header) > 2048 {
		return netip.Addr{}, false
	}
	parts := strings.Split(header, ",")
	// Reject unexpected hops/prefixes rather than returning a proxy as the visitor.
	if len(parts) != h.cfg.ProxyHops {
		return netip.Addr{}, false
	}
	chain := make([]netip.Addr, 0, len(parts)+1)
	for _, part := range parts {
		ip, err := netip.ParseAddr(strings.TrimSpace(part))
		if err != nil || ip.Zone() != "" {
			return netip.Addr{}, false
		}
		chain = append(chain, ip.Unmap())
	}
	chain = append(chain, peer)
	for _, ip := range chain[1:] {
		if !h.trusted(ip) {
			return netip.Addr{}, false
		}
	}
	ip := chain[0]
	return ip, public(ip) && !h.trusted(ip)
}
func clean(value string) *string {
	value = strings.TrimSpace(strings.Map(func(r rune) rune {
		if unicode.IsControl(r) || r == '\u2028' || r == '\u2029' {
			return -1
		}
		return r
	}, value))
	if value == "" || len([]rune(value)) > 96 {
		return nil
	}
	return &value
}
func (h *Handler) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("CDN-Cache-Control", "no-store")
	w.Header().Set("Cloudflare-CDN-Cache-Control", "no-store")
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.Header().Set("X-Content-Type-Options", "nosniff")
	result := Response{Approximate: true, Status: "unavailable"}
	if r.Method != "GET" {
		w.Header().Set("Allow", "GET")
		w.WriteHeader(http.StatusMethodNotAllowed)
		_ = json.NewEncoder(w).Encode(result)
		return
	}
	if r.URL.RawQuery != "" {
		w.WriteHeader(http.StatusBadRequest)
		_ = json.NewEncoder(w).Encode(result)
		return
	}
	if ip, ok := h.address(r); ok {
		value := ip.String()
		result.IP = &value
		result.Status = "partial"
		if loc, ok := h.lookup(r.Context(), ip); ok {
			result.City = clean(loc.City)
			result.Region = clean(loc.Region)
			result.Country = clean(loc.Country)
			if result.City != nil || result.Region != nil || result.Country != nil {
				result.Status = "available"
			}
		}
	}
	_ = json.NewEncoder(w).Encode(result)
}

// Bound optional lookup latency and concurrency, even if an adapter ignores cancellation.
func (h *Handler) lookup(parent context.Context, ip netip.Addr) (Location, bool) {
	if h.cfg.Locator == nil {
		return Location{}, false
	}
	select {
	case h.geoSlots <- struct{}{}:
	default:
		return Location{}, false
	}
	ctx, cancel := context.WithTimeout(parent, h.cfg.LookupTimeout)
	defer cancel()
	type answer struct {
		location Location
		err      error
	}
	result := make(chan answer, 1)
	go func() {
		defer func() { <-h.geoSlots }()
		loc, err := h.cfg.Locator.Lookup(ctx, ip)
		result <- answer{loc, err}
	}()
	select {
	case value := <-result:
		return value.location, value.err == nil && ctx.Err() == nil
	case <-ctx.Done():
		return Location{}, false
	}
}
