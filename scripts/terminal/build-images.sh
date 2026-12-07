#!/usr/bin/env bash
set -euo pipefail
# Trusted local build context only; never run builds on the website VPS.
: "${TERMINAL_BUILD_CONTEXT:?Set an explicit trusted local Docker build context}"
artifact_dir=$(realpath -- "$1")
cowrie_context=$(realpath -- "$2")
repo_root=$(git rev-parse --show-toplevel)
case "$artifact_dir/" in "$repo_root/"*) exit 1;; esac
case "$cowrie_context/" in "$repo_root/"*) exit 1;; esac
for file in terminald terminal-diagnostic; do test -x "$artifact_dir/bin/$file"; done
test -f "$cowrie_context/public.json"
test -d "$cowrie_context/wheels"
cp -- "$artifact_dir/bin/terminal-diagnostic" "$cowrie_context/terminal-diagnostic"
mkdir -p -- "$artifact_dir/gateway-context"
cp -- "$artifact_dir/bin/terminald" "$artifact_dir/bin/terminal-diagnostic" "$artifact_dir/gateway-context/"
cp -- "$cowrie_context/documents.json" "$artifact_dir/gateway-context/documents.json"
cp -- services/go/cmd/terminald/Dockerfile "$artifact_dir/gateway-context/Dockerfile"
# Pulls occur through trusted operator tooling; both RUN steps use no network.
docker --context "$TERMINAL_BUILD_CONTEXT" buildx version
docker --context "$TERMINAL_BUILD_CONTEXT" pull python:3.14.4-slim-trixie@sha256:2409290aa375de35f6492db84c700067d5c4c2aacfaf770c155d7528fb68bcf1
docker --context "$TERMINAL_BUILD_CONTEXT" build --network=none --pull=false -t bdb-terminal-cowrie:review "$cowrie_context"
docker --context "$TERMINAL_BUILD_CONTEXT" build --network=none --pull=false -t bdb-terminal-gateway:review "$artifact_dir/gateway-context"
cowrie_id=$(docker --context "$TERMINAL_BUILD_CONTEXT" image inspect --format '{{.Id}}' bdb-terminal-cowrie:review)
gateway_id=$(docker --context "$TERMINAL_BUILD_CONTEXT" image inspect --format '{{.Id}}' bdb-terminal-gateway:review)
python3 - "$artifact_dir" "$cowrie_id" "$gateway_id" <<'PY'
import json,pathlib,re,sys
for value in sys.argv[2:]:
    if not re.fullmatch(r'sha256:[0-9a-f]{64}',value):raise SystemExit('Invalid built image ID')
pathlib.Path(sys.argv[1]+'/images.json').write_text(json.dumps({'cowrie_image':sys.argv[2],'gateway_image':sys.argv[3]},indent=2)+'\n')
PY
docker --context "$TERMINAL_BUILD_CONTEXT" save -o "$artifact_dir/terminal-images.tar" "$cowrie_id" "$gateway_id"
