// Operator-only image packaging; never executes image content.
package main

import (
	"archive/tar"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"path"
	"path/filepath"
	"strings"
	"time"

	"github.com/google/go-containerregistry/pkg/authn"
	"github.com/google/go-containerregistry/pkg/name"
	v1 "github.com/google/go-containerregistry/pkg/v1"
	"github.com/google/go-containerregistry/pkg/v1/empty"
	"github.com/google/go-containerregistry/pkg/v1/mutate"
	"github.com/google/go-containerregistry/pkg/v1/remote"
	"github.com/google/go-containerregistry/pkg/v1/tarball"
)

const baseRef = "index.docker.io/library/python@sha256:2409290aa375de35f6492db84c700067d5c4c2aacfaf770c155d7528fb68bcf1"
const expandedLimit = int64(768 << 20)

type limitedBody struct {
	io.ReadCloser
	remaining int64
}

func (b *limitedBody) Read(p []byte) (int, error) {
	if b.remaining == 0 {
		var one [1]byte
		n, e := b.ReadCloser.Read(one[:])
		if n > 0 {
			return 0, errors.New("registry response exceeds bound")
		}
		return 0, e
	}
	if int64(len(p)) > b.remaining {
		p = p[:b.remaining]
	}
	n, e := b.ReadCloser.Read(p)
	b.remaining -= int64(n)
	return n, e
}

type registryTransport struct{}

func (registryTransport) RoundTrip(r *http.Request) (*http.Response, error) {
	hosts := map[string]bool{"index.docker.io": true, "registry-1.docker.io": true, "auth.docker.io": true, "production.cloudflare.docker.com": true, "production.cloudfront.docker.com": true, "docker-images-prod.6aa30f8b08e16409b46e0173d6de2f56.r2.cloudflarestorage.com": true}
	if r.URL.Scheme != "https" || !hosts[r.URL.Host] || r.URL.User != nil {
		return nil, fmt.Errorf("unapproved registry origin: %s", r.URL.Hostname())
	}
	response, e := remote.DefaultTransport.RoundTrip(r)
	if e != nil {
		return nil, errors.New("registry transport failed")
	}
	limit := int64(16 << 20)
	if strings.Contains(r.URL.Path, "/blobs/") || strings.Contains(r.URL.Host, "cloud") {
		limit = 256 << 20
	}
	if response.ContentLength > limit {
		response.Body.Close()
		return nil, errors.New("registry length exceeds bound")
	}
	response.Body = &limitedBody{response.Body, limit}
	return response, nil
}
func check(e error) {
	if e != nil {
		fmt.Fprintln(os.Stderr, e)
		os.Exit(1)
	}
}
func main() {
	if len(os.Args) != 3 {
		check(errors.New("usage: terminal-images base|assemble PRIVATE_DIR"))
	}
	dir, e := filepath.Abs(os.Args[2])
	check(e)
	check(os.MkdirAll(dir, 0700))
	switch os.Args[1] {
	case "base":
		check(base(dir))
	case "assemble":
		check(assemble(dir))
	default:
		check(errors.New("unknown mode"))
	}
}
func base(dir string) error {
	archive := filepath.Join(dir, "python-base.tar")
	identity := filepath.Join(dir, "base-manifest.json")
	ref, e := name.NewDigest(baseRef)
	if e != nil {
		return e
	}
	if _, e = os.Stat(archive); os.IsNotExist(e) {
		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Minute)
		defer cancel()
		img, e := remote.Image(ref, remote.WithContext(ctx), remote.WithAuth(authn.Anonymous), remote.WithTransport(registryTransport{}), remote.WithPlatform(v1.Platform{OS: "linux", Architecture: "amd64"}))
		if e != nil {
			return e
		}
		digest, e := img.Digest()
		if e != nil {
			return e
		}
		if digest.String() != ref.DigestStr() {
			return errors.New("base manifest mismatch")
		}
		manifest, e := img.RawManifest()
		if e != nil {
			return e
		}
		if e = tarball.WriteToFile(archive+".partial", ref, img); e != nil {
			os.Remove(archive + ".partial")
			return errors.New("base download failed")
		}
		if e = os.WriteFile(identity, manifest, 0600); e != nil {
			return e
		}
		if e = os.Rename(archive+".partial", archive); e != nil {
			return e
		}
	}
	img, e := tarball.ImageFromPath(archive, nil)
	if e != nil {
		return e
	}
	b, e := os.ReadFile(identity)
	if e != nil {
		return e
	}
	manifestHash := sha256.Sum256(b)
	if "sha256:"+hex.EncodeToString(manifestHash[:]) != ref.DigestStr() {
		return errors.New("pinned base manifest mismatch")
	}
	var manifest v1.Manifest
	if e = json.Unmarshal(b, &manifest); e != nil {
		return e
	}
	actual, e := img.ConfigName()
	if e != nil {
		return e
	}
	if manifest.Config.Digest != actual {
		return errors.New("cached base identity mismatch")
	}
	cfg, e := img.ConfigFile()
	if e != nil {
		return e
	}
	if cfg.OS != "linux" || cfg.Architecture != "amd64" || len(cfg.Config.Volumes) != 0 {
		return errors.New("unexpected platform or volumes")
	}
	layers, e := img.Layers()
	if e != nil {
		return e
	}
	if len(layers) != len(cfg.RootFS.DiffIDs) || len(layers) > 32 {
		return errors.New("invalid base layer count")
	}
	var total int64
	count := 0
	var removals []string
	for i, l := range layers {
		stream, e := l.Uncompressed()
		if e != nil {
			return e
		}
		h := sha256.New()
		bounded := &countReader{stream, 0, expandedLimit - total}
		reader := io.TeeReader(bounded, h)
		tr := tar.NewReader(reader)
		for {
			entry, e := tr.Next()
			if e == io.EOF {
				break
			}
			if e != nil {
				stream.Close()
				return e
			}
			count++
			if count > 100000 {
				return errors.New("too many base entries")
			}
			n := strings.TrimPrefix(entry.Name, "./")
			if entry.Typeflag == tar.TypeDir {
				n = strings.TrimSuffix(n, "/")
			}
			if n == "." || (n == "" && entry.Typeflag == tar.TypeDir) {
				continue
			}
			if n != path.Clean(n) || strings.HasPrefix(n, "/") || strings.HasPrefix(n, "../") || strings.ContainsRune(n, 0) {
				return fmt.Errorf("unsafe base entry: %q", n)
			}
			if strings.HasPrefix(path.Base(n), ".wh.") {
				return errors.New("base whiteout needs explicit review")
			}
			if (entry.Typeflag == tar.TypeReg || entry.Typeflag == tar.TypeRegA) && strings.HasPrefix(n, "usr/local/lib/python3.14/") && strings.HasSuffix(n, ".py") {
				if entry.Size > 8<<20 {
					return errors.New("oversized source")
				}
				target := filepath.Join(dir, "stdlib", filepath.FromSlash(n))
				if e = os.MkdirAll(filepath.Dir(target), 0700); e != nil {
					return e
				}
				f, e := os.OpenFile(target, os.O_CREATE|os.O_TRUNC|os.O_WRONLY, 0600)
				if e != nil {
					return e
				}
				_, e = io.Copy(f, tr)
				f.Close()
				if e != nil {
					return e
				}
			}
			if strings.HasPrefix(n, "usr/local/lib/python3.14/site-packages/pip") || strings.HasPrefix(n, "usr/local/bin/pip") || strings.HasPrefix(n, "root/.cache/") {
				removals = append(removals, n)
			}
		}
		_, e = io.Copy(io.Discard, reader)
		stream.Close()
		if e != nil {
			return e
		}
		total += bounded.count
		if hex.EncodeToString(h.Sum(nil)) != cfg.RootFS.DiffIDs[i].Hex {
			return errors.New("base layer digest mismatch")
		}
	}
	b, e = json.Marshal(removals)
	if e != nil {
		return e
	}
	if e = os.WriteFile(filepath.Join(dir, "base-removals.json"), b, 0600); e != nil {
		return e
	}
	fmt.Printf("Verified base: %d layers, %d entries, %d expanded bytes\n", len(layers), count, total)
	return nil
}

type countReader struct {
	reader       io.Reader
	count, limit int64
}

func (r *countReader) Read(p []byte) (int, error) {
	if r.count >= r.limit {
		return 0, errors.New("expanded size bound reached")
	}
	if int64(len(p)) > r.limit-r.count {
		p = p[:r.limit-r.count]
	}
	n, e := r.reader.Read(p)
	r.count += int64(n)
	return n, e
}
func assemble(dir string) error {
	if e := base(dir); e != nil {
		return e
	}
	baseImage, e := tarball.ImageFromPath(filepath.Join(dir, "python-base.tar"), nil)
	if e != nil {
		return e
	}
	images := map[name.Tag]v1.Image{}
	ids := map[string]string{}
	for _, kind := range []string{"cowrie", "gateway"} {
		img := baseImage
		if kind == "gateway" {
			img = empty.Image
		}
		layer, e := tarball.LayerFromFile(filepath.Join(dir, kind+"-layer.tar"))
		if e != nil {
			return e
		}
		img, e = mutate.AppendLayers(img, layer)
		if e != nil {
			return e
		}
		cfg, e := img.ConfigFile()
		if e != nil {
			return e
		}
		cfg.OS = "linux"
		cfg.Architecture = "amd64"
		cfg.Created = v1.Time{Time: time.Unix(0, 0).UTC()}
		cfg.History = nil
		cfg.Config = v1.Config{User: "10002:10002", Entrypoint: []string{"/terminald"}, Env: []string{"GOMEMLIMIT=96MiB", "GOMAXPROCS=1", "BDB_TERMINAL_DOCUMENTS=/public/documents.json"}}
		if kind == "cowrie" {
			cfg.Config = v1.Config{User: "10001:10001", Entrypoint: []string{"/usr/local/bin/python", "/app/entrypoint.py"}, WorkingDir: "/app", Env: []string{"PATH=/usr/local/bin:/usr/bin:/bin", "PYTHONDONTWRITEBYTECODE=1", "PYTHONUNBUFFERED=1", "PYTHONPATH=/app", "TZ=UTC"}}
		}
		img, e = mutate.ConfigFile(img, cfg)
		if e != nil {
			return e
		}
		id, e := img.ConfigName()
		if e != nil {
			return e
		}
		digest, e := img.Digest()
		if e != nil {
			return e
		}
		tag, e := name.NewTag("bdb-terminal-" + kind + ":review")
		if e != nil {
			return e
		}
		images[tag] = img
		ids[kind+"_image"] = id.String()
		ids[kind+"_manifest"] = digest.String()
	}
	out := filepath.Join(dir, "terminal-images.tar")
	if e = tarball.MultiWriteToFile(out, images); e != nil {
		return e
	}
	for tag, img := range images {
		loaded, e := tarball.ImageFromPath(out, &tag)
		if e != nil {
			return e
		}
		a, e := loaded.ConfigName()
		if e != nil {
			return e
		}
		b, e := img.ConfigName()
		if e != nil {
			return e
		}
		if a != b {
			return errors.New("archive config roundtrip failed")
		}
		ls, e := loaded.Layers()
		if e != nil {
			return e
		}
		cfg, e := loaded.ConfigFile()
		if e != nil {
			return e
		}
		for i, l := range ls {
			d, e := l.DiffID()
			if e != nil {
				return e
			}
			if d != cfg.RootFS.DiffIDs[i] {
				return errors.New("archive layer roundtrip failed")
			}
		}
	}
	b, e := json.MarshalIndent(ids, "", "  ")
	if e != nil {
		return e
	}
	if e = os.WriteFile(filepath.Join(dir, "images.json"), append(b, '\n'), 0600); e != nil {
		return e
	}
	fmt.Println("Image archive assembled and roundtrip verified; target import/runtime checks remain.")
	return nil
}
