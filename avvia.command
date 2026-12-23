#!/bin/bash
# Double click (macOS): starts a local server and opens Chordaloopa in the browser.
cd "$(dirname "$0")" || exit 1

if ! command -v python3 >/dev/null 2>&1; then
  echo "python3 not found. Install it (e.g. 'xcode-select --install') and try again."
  read -r -p "Press Enter to close..."
  exit 1
fi

open_browser() {
  if command -v open >/dev/null 2>&1; then open "$1"; else xdg-open "$1"; fi
}

PORT=5173
while lsof -nP -iTCP:"$PORT" -sTCP:LISTEN >/dev/null 2>&1; do
  # If it is already Chordaloopa, reopen it: another port would mean an empty library and settings.
  if curl -fs -m 2 "http://localhost:$PORT/manifest.webmanifest" | grep -q '"Chordaloopa"'; then
    open_browser "http://localhost:$PORT/"
    exit 0
  fi
  PORT=$((PORT + 1))
done

python3 -m http.server "$PORT" --bind 127.0.0.1 >/dev/null 2>&1 &
SERVER=$!
trap 'kill "$SERVER" 2>/dev/null' EXIT
trap 'exit 0' INT TERM HUP

sleep 1
URL="http://localhost:$PORT/"
echo "Chordaloopa is running at $URL"
echo "Close this window (or press Ctrl+C) to stop it."
open_browser "$URL"
wait "$SERVER"
