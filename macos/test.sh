#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
out=$(mktemp -d)
cleanup() {
  if [[ -n "${pid:-}" ]]; then kill "$pid" 2>/dev/null || true; wait "$pid" 2>/dev/null || true; fi
  rm -rf "$out"
}
trap cleanup EXIT
ditto -xk dist/RE-VIEW-macOS-universal.zip "$out"
app="$out/RE-VIEW.app"
for exe in RE-VIEW idle-macos; do
  lipo "$app/Contents/MacOS/$exe" -verify_arch arm64 x86_64
done
export RE_VIEW_HOME="$out/Application Support/RE-VIEW"
export DAYSCOPE_PORT=47839 DAYSCOPE_AW_PORT=47840
node "$app/Contents/Resources/server.js" &
pid=$!
for attempt in {1..30}; do
  curl -fs "http://127.0.0.1:$DAYSCOPE_PORT/" >/dev/null && break
  sleep 0.2
done
curl -fsS --max-time 5 -H 'X-RE-View: 1' \
  "http://127.0.0.1:$DAYSCOPE_PORT/api/overview?mode=demo" > "$out/overview.json"
node -e 'require("node:assert")(require(process.argv[1]).record.total > 0)' "$out/overview.json"
test -d "$RE_VIEW_HOME/data/reports"
codesign --verify --deep --strict "$app"
