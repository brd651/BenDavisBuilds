#!/usr/bin/env bash
# Compile on the controller/CI, never on the web host. Output stays separate from static assets.
set -euo pipefail
artifact=${1:?Supply a private absolute artifact directory}
root=$(git rev-parse --show-toplevel)
[[ $artifact == /* ]]
mkdir -p "$artifact"
artifact=$(realpath "$artifact")
[[ $artifact != "$root" && $artifact != "$root/"* ]]
(cd "$root/services/go" && CGO_ENABLED=0 GOOS=linux GOARCH=amd64 go build -trimpath -ldflags='-s -w' -o "$artifact/contactd" ./cmd/contactd)
chmod 755 "$artifact/contactd"
(cd "$artifact" && sha256sum contactd > SHA256SUMS)
printf '%s\n' "$(git rev-parse HEAD)" > "$artifact/source-commit.txt"
