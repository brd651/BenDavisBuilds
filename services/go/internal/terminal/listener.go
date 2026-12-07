package terminal

import (
	"net"
	"sync"
)

// Bound accepted HTTP/WS transports, including requests that never authenticate.
type LimitedListener struct {
	net.Listener
	slots chan struct{}
}

func LimitListener(listener net.Listener) *LimitedListener {
	return &LimitedListener{Listener: listener, slots: make(chan struct{}, 16)}
}

type limitedConn struct {
	net.Conn
	release func()
	once    sync.Once
}

func (c *limitedConn) Close() error { e := c.Conn.Close(); c.once.Do(c.release); return e }
func (l *LimitedListener) Accept() (net.Conn, error) {
	for {
		c, e := l.Listener.Accept()
		if e != nil {
			return nil, e
		}
		select {
		case l.slots <- struct{}{}:
			return &limitedConn{Conn: c, release: func() { <-l.slots }}, nil
		default:
			_ = c.Close()
		}
	}
}
