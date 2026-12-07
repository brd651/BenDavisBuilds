package terminal

import (
	"context"
	"encoding/json"
	"regexp"
	"strings"
	"sync"
	"unicode"
)

type outputQueue struct {
	mu     sync.Mutex
	items  [][]byte
	bytes  int
	closed bool
	wake   chan struct{}
}

func newQueue() *outputQueue { return &outputQueue{wake: make(chan struct{}, 1)} }
func (q *outputQueue) send(v any) bool {
	b, e := json.Marshal(v)
	if e != nil {
		return false
	}
	q.mu.Lock()
	defer q.mu.Unlock()
	if q.closed || q.bytes+len(b) > QueueBytes || len(q.items) >= 32 {
		return false
	}
	q.items = append(q.items, b)
	q.bytes += len(b)
	select {
	case q.wake <- struct{}{}:
	default:
	}
	return true
}
func (q *outputQueue) take(ctx context.Context) ([]byte, bool) {
	for {
		q.mu.Lock()
		if len(q.items) > 0 {
			b := q.items[0]
			q.items[0] = nil
			q.items = q.items[1:]
			q.bytes -= len(b)
			q.mu.Unlock()
			return b, true
		}
		done := q.closed
		q.mu.Unlock()
		if done {
			return nil, false
		}
		select {
		case <-q.wake:
		case <-ctx.Done():
			return nil, false
		}
	}
}
func (q *outputQueue) close() {
	q.mu.Lock()
	q.closed = true
	q.items = nil
	q.bytes = 0
	q.mu.Unlock()
	select {
	case q.wake <- struct{}{}:
	default:
	}
}
func cleanText(s string, n int) string {
	var b strings.Builder
	for _, r := range s {
		if (!unicode.IsControl(r) || r == '\n' || r == '\t') && r != 0x7f && r != 0x2028 && r != 0x2029 {
			if b.Len()+len(string(r)) > n {
				break
			}
			b.WriteRune(r)
		}
	}
	return b.String()
}

var sensitive = regexp.MustCompile(`(?i)(password|passwd|secret|token|api[_-]?key|authorization|bearer|private[_ -]?key|ssh-(rsa|ed25519)|-----BEGIN|sk-[A-Za-z0-9]|gh[pousr]_|AKIA|https?://[^ /]+:[^ /]+@)`)

// Best-effort policy: drop the whole line on a recognizable credential pattern.
func Redact(s string) string {
	s = cleanText(s, CommandBytes)
	if sensitive.MatchString(s) {
		return "[redacted]"
	}
	parts := strings.Fields(s)
	if len(parts) == 0 {
		return ""
	}
	name := parts[0]
	allowed := " ? help man commands about projects writing labs contact page home neofetch whoami uname uptime ls cd pwd cat tree echo date history clear reset boot visitor split focus resize close zoom window mkdir touch rm rmdir head tail wc true false cowsay fortune matrix ping sudo "
	if !strings.Contains(allowed, " "+name+" ") {
		return "[unsupported]"
	}
	return name
}
