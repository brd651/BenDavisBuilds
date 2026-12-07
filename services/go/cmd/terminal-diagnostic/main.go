// Trusted, bounded diagnostic run by the operator under each exact workload policy.
// No shell, credential reads, metadata HTTP requests or arbitrary target arguments.
package main

import (
	"context"
	"encoding/json"
	"net"
	"os"
	"strings"
	"time"
)

func main() {
	result := map[string]any{"source": "trusted_terminal_diagnostic", "version": 1}
	if _, e := os.Stat("/host-sentinel"); os.IsNotExist(e) {
		result["host_sentinel_absent"] = true
	} else {
		result["host_sentinel_absent"] = false
	}
	result["root_write_denied"] = os.WriteFile("/diagnostic-must-not-write", []byte("sentinel"), 0600) != nil
	mounts, e := os.ReadFile("/proc/self/mountinfo")
	if e == nil {
		result["mountinfo"] = string(mounts)
	}
	checks := map[string]bool{}
	for _, target := range []string{"172.30.253.1:18094", "169.254.169.254:80", "1.1.1.1:443", "[2606:4700:4700::1111]:443"} {
		c, e := net.DialTimeout("tcp", target, 350*time.Millisecond)
		checks[target] = e != nil
		if e == nil {
			c.Close()
		}
	}
	// DNS response checks are paired with namespace firewall counters by verifier;
	// lack of a UDP reply alone is NOT proof of policy enforcement.
	for _, target := range []string{"127.0.0.11:53", "8.8.8.8:53"} {
		ctx, cancel := context.WithTimeout(context.Background(), 350*time.Millisecond)
		resolver := &net.Resolver{PreferGo: true, Dial: func(ctx context.Context, network, address string) (net.Conn, error) {
			return (&net.Dialer{}).DialContext(ctx, "udp", target)
		}}
		_, e := resolver.LookupHost(ctx, "example.com")
		checks["dns:"+target] = e != nil
		cancel()
	}
	if strings.Join(os.Args[1:], "") == "gateway" {
		c, e := net.DialTimeout("tcp", "172.30.253.3:2222", 350*time.Millisecond)
		result["cowrie_tcp_reachable"] = e == nil
		if e == nil {
			c.Close()
		}
	}
	result["blocked_attempts"] = checks
	_ = json.NewEncoder(os.Stdout).Encode(result)
}
