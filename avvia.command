#!/bin/bash
# Doppio click (macOS): avvia un server locale e apre Chordaloopa nel browser.
cd "$(dirname "$0")" || exit 1

if ! command -v python3 >/dev/null 2>&1; then
  echo "python3 non trovato. Installalo (es. 'xcode-select --install') e riprova."
  read -r -p "Premi Invio per chiudere..."
  exit 1
fi

PORT=5173
while lsof -nP -iTCP:"$PORT" -sTCP:LISTEN >/dev/null 2>&1; do
  PORT=$((PORT + 1))
done

python3 -m http.server "$PORT" --bind 127.0.0.1 >/dev/null 2>&1 &
SERVER=$!
trap 'kill "$SERVER" 2>/dev/null' EXIT
trap 'exit 0' INT TERM HUP

sleep 1
URL="http://localhost:$PORT/"
echo "Chordaloopa è attiva su $URL"
echo "Chiudi questa finestra (o premi Ctrl+C) per spegnerla."
if command -v open >/dev/null 2>&1; then open "$URL"; else xdg-open "$URL"; fi
wait "$SERVER"
