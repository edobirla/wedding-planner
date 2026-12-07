# Wedding Planner

Web app per organizzare il matrimonio: invitati per famiglia (adulti/bambini, menù), regali, tavoli, budget e pagamenti, cose da fare, fornitori e liste varie. Funziona su telefono, iPad e Mac, senza build e senza dipendenze.

## Avvio in locale

Serve un server statico qualsiasi (i moduli ES non funzionano da `file://`):

```bash
python3 -m http.server 8080
```

Poi apri http://localhost:8080.

### Musica (YouTube → mp3, export per il DJ)

Scaricare da YouTube ed esportare la cartella per il DJ funziona solo sul Mac, con il server di `tools/server.py` al posto di `http.server`:

```bash
pip3 install yt-dlp imageio-ffmpeg   # una volta sola
python3 tools/server.py
```

Le canzoni vanno su Firestore come i PDF, quindi si ascoltano e si tagliano da qualsiasi dispositivo. L'export crea sul Desktop `Musica …/01 Cerimonia/01 Titolo.mp3`, con i tagli applicati.

## Dati e privacy

Il codice non contiene dati personali.

- I dati sono condivisi su **Firebase** (progetto in `js/firebase.js`): accesso con Google, stato in un unico documento Firestore `weddings/main`, PDF in `files/` divisi in pezzi da ~900 KB (senza Firebase Storage, che richiede il piano a pagamento).
- La config web di Firebase nel codice non è segreta. Chi può leggere e scrivere lo decidono le **regole di sicurezza**, che contengono le email degli sposi e quindi stanno in `private/firestore.rules` (fuori da git): vanno incollate in Console Firebase → Firestore → Regole.
- Al primissimo accesso, se su Firestore non c'è ancora nulla, l'app carica i dati di quel dispositivo (`localStorage`) oppure `private/seed.json`.
- La cartella `private/` e i backup (`matrimonio-backup-*.json`) sono in `.gitignore`.
- Impostazioni → Scarica backup / Importa backup per una copia di sicurezza (i PDF non sono inclusi).

## Installarla su iPhone / iPad

Apri l'app in Safari → Condividi → "Aggiungi alla schermata Home". Si apre a tutto schermo come un'app.
Il dominio da cui si apre l'app (es. `utente.github.io`) va aggiunto in Console Firebase → Authentication → Impostazioni → Domini autorizzati.

## Struttura

```
index.html            shell dell'app
css/app.css           design system
js/app.js             routing e navigazione
js/store.js           stato, salvataggio (adapter) e migrazioni dei dati
js/firebase.js        accesso Google, Firestore, file a pezzi
js/files.js           PDF e canzoni (Firestore + cache IndexedDB)
tools/server.py       server locale per il Mac: YouTube → mp3 ed export per il DJ
js/model.js           calcoli (totali invitati, menù, budget, scadenze)
js/ui.js              icone, form, sheet, formattazione
js/views/*.js         una vista per sezione
private/              dati personali (ignorato da git)
```
