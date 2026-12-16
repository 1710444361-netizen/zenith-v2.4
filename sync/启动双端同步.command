#!/bin/zsh
set -e
cd "${0:A:h}"
export PATH="$HOME/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
export NEXT_TELEMETRY_DISABLED=1
if ! command -v node >/dev/null; then
  echo '需安装 Node.js 22 或 24 和 npm。'
  exit 1
fi
if curl -fsS --max-time 2 http://127.0.0.1:3906/sync.html | grep -q '同步行程'; then
  open http://127.0.0.1:3906/sync.html 'http://127.0.0.1:3907/#/sync'
  exit 0
fi
if [[ ! -f node_modules/next/dist/bin/next ]]; then
  if command -v npm >/dev/null; then
    npm ci --no-audit --no-fund
  elif [[ -f ../package/bin/npm-cli.js ]]; then
    node ../package/bin/npm-cli.js ci --no-audit --no-fund
  else
    echo '首次安装需要 npm。'
    exit 1
  fi
fi
if [[ ! -f .next/BUILD_ID ]]; then
  node node_modules/next/dist/bin/next build
fi
(
  for attempt in {1..30}; do
    if curl -fsS --max-time 1 http://127.0.0.1:3906/sync.html 2>/dev/null | grep -q '同步行程'; then
      open http://127.0.0.1:3906/sync.html 'http://127.0.0.1:3907/#/sync'
      break
    fi
    sleep 1
  done
) &
exec node local.mjs
