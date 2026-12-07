// terminald has no Contact/mail/database imports or credential access.
package main

import (
	"context"
	"encoding/json"
	"github.com/brd651/BenDavisBuilds/services/go/internal/terminal"
	"github.com/brd651/BenDavisBuilds/services/go/internal/visitor"
	"log"
	"net"
	"net/http"
	"os"
	"os/signal"
	"sync/atomic"
	"syscall"
	"time"
)

func main() {
	source, e := visitor.FromEnv(os.Getenv)
	if e != nil {
		log.Fatal("invalid terminal source trust configuration")
	}
	docs := map[string]string{}
	if path := os.Getenv("BDB_TERMINAL_DOCUMENTS"); path != "" {
		b, e := os.ReadFile(path)
		if e != nil || len(b) > 65536 {
			log.Fatal("invalid public document manifest")
		}
		if json.Unmarshal(b, &docs) != nil {
			log.Fatal("invalid public document manifest")
		}
	}
	events := make(chan terminal.Event, 64)
	var dropped atomic.Uint64
	go func() {
		for event := range events {
			_ = json.NewEncoder(os.Stdout).Encode(event)
		}
	}()
	g, e := terminal.New(terminal.Config{Enabled: os.Getenv("BDB_TERMINAL_ENABLED") == "true", Origin: os.Getenv("BDB_TERMINAL_ORIGIN"), Backend: os.Getenv("BDB_TERMINAL_BACKEND"), HostKey: os.Getenv("BDB_TERMINAL_HOST_PIN"), Source: source.PublicAddress, Documents: docs, Log: func(e terminal.Event) {
		select {
		case events <- e:
		default:
			for {
				n := dropped.Load()
				if n == ^uint64(0) || dropped.CompareAndSwap(n, n+1) {
					break
				}
			}
		}
	}})
	if e != nil {
		log.Fatal("invalid terminal configuration")
	}
	srv := &http.Server{Addr: "0.0.0.0:8080", Handler: g, ReadHeaderTimeout: 2 * time.Second, ReadTimeout: 5 * time.Second, IdleTimeout: 10 * time.Second, MaxHeaderBytes: 4096}
	ctx, cancel := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer cancel()
	go func() {
		<-ctx.Done()
		g.Close()
		deadline, done := context.WithTimeout(context.Background(), 2*time.Second)
		defer done()
		_ = srv.Shutdown(deadline)
	}()
	listener, err := net.Listen("tcp", srv.Addr)
	if err != nil {
		log.Fatal("terminal bind failed")
	}
	if e = srv.Serve(terminal.LimitListener(listener)); e != nil && e != http.ErrServerClosed {
		log.Fatal("terminal listener ended")
	}
}
