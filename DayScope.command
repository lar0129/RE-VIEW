#!/bin/zsh
set -eu
cd "$(dirname "$0")"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if ! command -v node >/dev/null; then
  echo "Install Node.js 22.14 or newer first."
  exit 1
fi
if ! curl -fsS -H 'X-DayScope: 1' http://127.0.0.1:47831/api/state >/dev/null 2>&1; then
  mkdir -p data
  nohup node "$PWD/server.js" >data/server.log 2>&1 </dev/null &
  echo $! >data/dashboard.pid
fi
for attempt in {1..20}; do
  if curl -fsS -H 'X-DayScope: 1' http://127.0.0.1:47831/api/state >/dev/null 2>&1; then
    open 'http://127.0.0.1:47831/?mode=live'
    exit 0
  fi
  sleep .3
done
echo "DayScope did not start. See data/server.log."
exit 1
