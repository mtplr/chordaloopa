# Chordaloopa

Basi musicali da un giro di accordi, direttamente nel browser: per improvvisare, allenare l'orecchio e studiare. Nessun account, nessun backend, funziona offline.

Di [Matteo Paolieri](https://matteopaolieri.com).

**[Apri l'app](https://mtplr.github.io/chordaloopa/)** · [English version](README.md)

## Cosa fa

- 21 stili con batteria, basso e accompagnamento coerenti, raggruppati per genere, strumenti campionati e mixer
- **Tuner** (voce, sax soprano, contralto, tenore e baritono con nota scritta e reale, chitarra, ukulele, basso) e **metronomo** con tempo proprio, apribili dalla barra in alto
- Una **chart** in stile iReal Pro: sezioni (A, B, Verse…), ritornelli, prima e seconda volta, `%`, Segno, Coda, D.S. al Coda, D.C. al Fine, N.C., colpi e cambi di metro
- Si scrive **a testo** o si modifica **in griglia** con drag & drop: le due viste restano sincronizzate, con annulla e ripeti
- Import di brani e playlist da **iReal Pro** (ritornelli e salti sono seguiti, non appiattiti) e link per tornare in iReal Pro
- Tasto **Key** (C, Si♭, Mi♭, La) per leggere il chart con uno strumento traspositore; l'audio resta in suoni reali
- Accordi scritti per sigla (anche `G-7`, `CΔ7`, `Bø`, `C^7`) o in numeri romani (`ii V7 Imaj7 @Bb`), generatore e riarmonizzatore
- Editor a griglia per creare i tuoi stili
- Pratica: conteggio (1 o 2 battute), speed trainer, 12 tonalità, battute mute, accordi nascosti, **loop delle sole battute selezionate**
- **Analisi armonica** (Harmony): tonalità di ogni sezione in colori pastello, numeri romani per funzione, ii–V–I, dominanti secondarie e sostituzioni di tritono con frecce verso l'accordo che risolvono; scale consigliate per accordo e manico di chitarra a 12 tasti
- Diagramma di pianoforte e chitarra per l'accordo in corso; accordi anche in numeri romani
- **Setlist** che suonano un brano dopo l'altro, **stampa / PDF**, sessioni in cartelle
- Export MP3, WAV e MIDI multitraccia; libreria sessioni; installabile come app

## Come si usa

1. Scrivi la chart in **Chart**, scegli un preset oppure apri **Library** e carica uno standard (Autumn Leaves, Fly Me to the Moon, Blue Bossa, Summertime).
2. Scegli stile e BPM nella barra in alto e premi **Play** (o la barra spaziatrice).
3. Ogni accordo si riempie mentre suona, poi tocca al successivo. Sotto la sigla ci sono le note: la **3ª in giallo**, la **5ª in azzurro**.

Scorciatoie: `Space` play/stop, `Invio` tap tempo, `+`/`-` trasposizione, `1`-`4` lunghezza battuta (1x, 2x, ½x, ¼x), `E` modifica in griglia, `B` chart in Do/Si♭/Mi♭/La, `S` salva.

## Scrivere una chart

Una chart è testo semplice: le battute si separano con `|`, a capo e spazi sono liberi, e la griglia sopra mostra il risultato. Ogni battuta dura quanto **Bar length** (1x = una battuta del metro); due accordi nella stessa battuta se la dividono.

```text
[A] |: E9 | G-6 | E9 | G-6 |
    | D | D7 Db7 C7 B7 |1. E9 | A7 Bb7 A7 :|
                       |2. E9 | A7 D6 ||
[B] | D7 | % | G6 | % | E7 | % | A7 | % ||
[A] | E9 | G-6 | E9 | G-6 | D | D7 Db7 C7 B7 | E9 | A7 D6 |]
```

| Scrivi | Significa |
|---|---|
| `[A]` `[Verse x2 int=4 style=bossa fill=off]` | Sezione. Opzioni: `xN` la suona N volte, `int=` intensità 1–5, `style=` un altro stile, `fill=off` niente fill, `key=Bb` tonalità per i numeri romani |
| `\| C \| F G \|` | Battute. Due accordi si dividono la battuta; vale anche `C_G` |
| `C . . F` | Accordi sui movimenti: Do ne prende tre, Fa uno. La griglia li disegna larghi come i loro movimenti, con barrette sui tempi tenuti; nell'editor `[` e `]` accorciano o allungano di un movimento l'accordo scelto |
| `%` `%%` | Ripete la battuta precedente, o le due precedenti |
| `\|: … :\|` `:\| x3` | Ritornello (due volte, o 3). Vale anche `{ }` |
| `\|1. … :\| \|2. …` | Prima e seconda volta |
| `Segno` `Coda` `To Coda` `Fine` | Segni (anche 𝄋 𝄌) |
| `D.S. al Coda` `D.S. al Fine` `D.C. al Fine` `D.C. al Coda` `D.S.` `D.C.` | Salti, scritti a fine battuta |
| `N.C.` | Nessun accordo: la batteria continua |
| `C!` `>C` | Un colpo (la band si ferma) · un accordo anticipato di un ottavo |
| `T3/4` | Cambio di metro da questa battuta |
| `(Bb7)` `"Solos"` | Accordo alternativo e annotazione, solo a schermo |
| `ii V7 Imaj7 @Bb` | Numeri romani con tonalità: si convertono quando esci dal campo |

Dopo un **D.S.** o un **D.C.** i ritornelli non si rifanno e si suona solo l'ultima volta. Una chart con una sola sezione e senza ritornelli suona come un loop; il resto suona come un brano, una volta per giro negli export (**Choruses** in Groove).

### In griglia

Premi **Edit** (o `E`). Clicca una battuta per selezionarla (Shift per un intervallo), trascinala per spostarla (Alt, o **Copy: on**, per copiarla), doppio click o scrivi per cambiarne gli accordi, `Canc` per eliminarla. Trascina un simbolo dalla tavolozza su una battuta, oppure cliccalo con una battuta selezionata: ritornelli, volte, Segno, Coda, salti, `%`, N.C., metro. I tasti sotto la tavolozza sono gli accordi della tonalità scelta in **Write**. Trascina il nome di una sezione per riordinarle. `Ctrl/Cmd+Z` annulla; il testo mostra sempre ciò che hai scritto e si può ancora modificare a mano. **Loop selection** studia solo le battute selezionate.

## Setlist e stampa

Nella **Library** crea una setlist, premi **Add to setlist** su un brano e riordina con le frecce o trascinando. **Play all** suona i brani in ordine, ognuno per i giri scelti in Groove, e passa al successivo da solo. **Print** (e **Print / PDF** sotto Export) apre la stampa con una pagina di lead sheet per brano: scegli «Salva come PDF» per avere un file. Le sessioni si possono mettere in **cartelle** dalla Library.

## Import da iReal Pro

In iReal Pro condividi un brano o una playlist come **HTML**, oppure copia il link `irealb://`. In **Library** apri il file o incolla il link: i brani finiscono in **My sessions** come chart modificabili, con sezioni, ritornelli, volte, Segno/Coda, D.S./D.C., N.C., cambi di metro, BPM e accordo finale; l'app segnala ciò che non ha saputo seguire. Per tornare in iReal Pro usa **iReal Pro link** (sotto Export, o su una sessione della Library) e incolla il link in iReal Pro. I chart restano nel tuo browser (IndexedDB), quindi ci stanno anche playlist grandi. Cancellando i dati del sito li perdi: con **Export** nella Library tieni un backup.

## Finale

I brani (chart con sezioni, ritornelli o salti), e qualsiasi giro con un **Ending chord**, chiudono gli export con una battuta tenuta e il crash.

## Avvio

- **macOS:** doppio click su `avvia.command`
- **Linux:** `./avvia.sh`
- **Ovunque:** `python3 -m http.server 5173` e apri <http://localhost:5173>

L'app richiede un server: aprire `index.html` come file non funziona.

## Licenze

Codice MIT ([LICENSE](LICENSE)). Librerie e campioni in `vendor/` hanno le proprie licenze: [vendor/LICENSES.md](vendor/LICENSES.md).
