# Chordaloopa

Basi musicali da un giro di accordi, direttamente nel browser: per improvvisare, allenare l'orecchio e studiare. Nessun account, nessun backend, funziona offline.

[English version](README.md)

## Cosa fa

- 16 stili con batteria, basso e accompagnamento coerenti, strumenti campionati e mixer
- Accordi scritti per sigla o in numeri romani (`ii V7 Imaj7 @Bb`), generatore e riarmonizzatore
- Struttura del brano a sezioni, editor a griglia per creare i tuoi stili
- Pratica: conteggio, speed trainer, 12 tonalità, battute mute, accordi nascosti
- Export MP3, WAV e MIDI multitraccia; libreria sessioni; installabile come app

## Avvio

- **macOS:** doppio click su `avvia.command`
- **Linux:** `./avvia.sh`
- **Ovunque:** `python3 -m http.server 5173` e apri <http://localhost:5173>

L'app richiede un server: aprire `index.html` come file non funziona.

## Licenze

Codice MIT ([LICENSE](LICENSE)). Librerie e campioni in `vendor/` hanno le proprie licenze: [vendor/LICENSES.md](vendor/LICENSES.md).
