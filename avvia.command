#!/bin/bash
# Doppio click (macOS): avvia un server locale e apre Chordaloopa nel browser.
cd "$(dirname "$0")" || exit 1

if ! command -v python3 >/dev/null 2>&1; then
  echo "python3 non trovato. Installalo (es. 'xcode-select --install') e riprova."
  read -r -p "Premi Invio per chiudere..."
  exit 1
fi

open_browser() {
  if command -v open >/dev/null 2>&1; then open "$1"; else xdg-open "$1"; fi
}

PORT=5173
while lsof -nP -iTCP:"$PORT" -sTCP:LISTEN >/dev/null 2>&1; do
  # Se è già Chordaloopa, riapro quella: cambiare porta significherebbe libreria e impostazioni vuote.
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
echo "Chordaloopa è attiva su $URL"
echo "Chiudi questa finestra (o premi Ctrl+C) per spegnerla."
open_browser "$URL"
wait "$SERVER"
