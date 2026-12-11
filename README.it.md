# Chordaloopa

Basi musicali da un giro di accordi, direttamente nel browser: per improvvisare, allenare l'orecchio e studiare. Nessun account, nessun backend, funziona offline.

Di [Matteo Paolieri](https://matteopaolieri.com).

**[Apri l'app](https://mtplr.github.io/chordaloopa/)** · [English version](README.md)

## Cosa fa

- 16 stili con batteria, basso e accompagnamento coerenti, strumenti campionati e mixer
- Import di brani e playlist da **iReal Pro**
- Tasto **Key** (C, Si♭, Mi♭, La) per leggere il chart con uno strumento traspositore; l'audio resta in suoni reali
- Accordi scritti per sigla o in numeri romani (`ii V7 Imaj7 @Bb`), generatore e riarmonizzatore
- Struttura del brano a sezioni, editor a griglia per creare i tuoi stili
- Pratica: conteggio, speed trainer, 12 tonalità, battute mute, accordi nascosti
- Export MP3, WAV e MIDI multitraccia; libreria sessioni; installabile come app

## Come si usa

1. Scrivi gli accordi in **Progression**, scegli un preset oppure apri **Library** e carica uno standard (Autumn Leaves, Fly Me to the Moon, Blue Bossa, Summertime).
2. Scegli stile e BPM nella barra in alto e premi **Play** (o la barra spaziatrice).
3. Ogni accordo si riempie mentre suona, poi tocca al successivo. Sotto la sigla ci sono le note: la **3ª in giallo**, la **5ª in azzurro**.

Scorciatoie: `Space` play/stop, `Invio` tap tempo, `+`/`-` trasposizione, `1`-`4` durata accordo, `B` chart in Do/Si♭/Mi♭/La, `S` salva.

Due accordi nella stessa battuta si uniscono con il trattino basso: `Cmaj7_A7`.

## Import da iReal Pro

In iReal Pro condividi un brano o una playlist come **HTML**, oppure copia il link `irealb://`. In **Library** apri il file o incolla il link: i brani finiscono in **My sessions** con sezioni, ripetizioni, BPM e accordo finale. D.C., D.S., coda e cambi di tempo a metà brano non vengono seguiti (l'app lo segnala). I chart restano nel tuo browser (IndexedDB), quindi ci stanno anche playlist grandi. Cancellando i dati del sito li perdi: con **Export** nella Library tieni un backup.

## Finale

I brani a sezioni, e qualsiasi giro con un **Ending chord** (sotto la progressione), chiudono gli export con una battuta tenuta e il crash.

## Avvio

- **macOS:** doppio click su `avvia.command`
- **Linux:** `./avvia.sh`
- **Ovunque:** `python3 -m http.server 5173` e apri <http://localhost:5173>

L'app richiede un server: aprire `index.html` come file non funziona.

## Licenze

Codice MIT ([LICENSE](LICENSE)). Librerie e campioni in `vendor/` hanno le proprie licenze: [vendor/LICENSES.md](vendor/LICENSES.md).
