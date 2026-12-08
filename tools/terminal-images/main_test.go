package main

import (
	"errors"
	"io"
	"net/http"
	"strings"
	"testing"
)

func TestResponseByteLimit(t *testing.T) {
	body := &limitedBody{io.NopCloser(strings.NewReader("12345")), 4}
	got, e := io.ReadAll(body)
	if string(got) != "1234" || e == nil {
		t.Fatalf("byte bound failed: %q %v", got, e)
	}
	exact := &limitedBody{io.NopCloser(strings.NewReader("1234")), 4}
	got, e = io.ReadAll(exact)
	if string(got) != "1234" || e != nil {
		t.Fatalf("exact bound rejected: %q %v", got, e)
	}
}
func TestRegistryOriginRestriction(t *testing.T) {
	for _, url := range []string{"http://registry-1.docker.io/v2/", "https://example.org/v2/", "https://registry-1.docker.io.example.org/v2/", "https://registry-1.docker.io:444/v2/", "https://user:pass@registry-1.docker.io/v2/"} {
		request, e := http.NewRequest("GET", url, nil)
		if e != nil {
			t.Fatal(e)
		}
		if _, e = (registryTransport{}).RoundTrip(request); e == nil {
			t.Fatalf("unexpected allowed origin: %s", url)
		}
	}
}
func TestExpandedBound(t *testing.T) {
	reader := &countReader{strings.NewReader("12345"), 0, 4}
	got, e := io.ReadAll(reader)
	if string(got) != "1234" || e == nil || errors.Is(e, io.EOF) {
		t.Fatalf("expanded bound failed: %q %v", got, e)
	}
}
