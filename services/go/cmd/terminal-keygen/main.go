// Trusted operator helper. Its stdout MUST be captured directly in operator
// memory, never a terminal/log/artifact. The private key never enters argv/env.
package main

import (
	"crypto/ed25519"
	"crypto/rand"
	"encoding/json"
	"encoding/pem"
	"golang.org/x/crypto/ssh"
	"os"
)

func main() {
	_, private, e := ed25519.GenerateKey(rand.Reader)
	if e != nil {
		os.Exit(1)
	}
	block, e := ssh.MarshalPrivateKey(private, "")
	if e != nil {
		os.Exit(1)
	}
	pub, e := ssh.NewPublicKey(private.Public())
	if e != nil {
		os.Exit(1)
	}
	_ = json.NewEncoder(os.Stdout).Encode(struct {
		Private string `json:"private"`
		Public  string `json:"public"`
	}{string(pem.EncodeToMemory(block)), string(ssh.MarshalAuthorizedKey(pub))})
}
