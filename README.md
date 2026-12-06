# Wedding Planner

Web app per organizzare il matrimonio: invitati per famiglia (adulti/bambini, menù), donazioni, tavoli, budget e pagamenti, cose da fare, fornitori e liste varie. Funziona su telefono, iPad e Mac, senza build e senza dipendenze.

## Avvio in locale

Serve un server statico qualsiasi (i moduli ES non funzionano da `file://`):

```bash
python3 -m http.server 8080
```

Poi apri http://localhost:8080.

## Dati personali

Il codice non contiene dati personali.

- Al primo avvio l'app carica `private/seed.json`, se esiste. Altrimenti parte vuota.
- Dopo il primo avvio i dati vivono nel `localStorage` del browser (chiave `wedding-planner-v1`).
- La cartella `private/` e i backup (`matrimonio-backup-*.json`) sono in `.gitignore`: non finiscono mai su GitHub.
- Per passare i dati da un dispositivo all'altro: Impostazioni → Scarica backup / Importa backup.
- I PDF di preventivi e contratti stanno in IndexedDB sullo stesso dispositivo (database `wedding-files`) e **non** sono nel backup.

## Installarla su iPhone / iPad

Apri l'app in Safari → Condividi → "Aggiungi alla schermata Home". Si apre a tutto schermo come un'app.

## Condivisione con Firebase (prossimo passo)

Tutto lo stato è un unico documento JSON. L'unico punto da cambiare è `localAdapter` in `js/store.js`, che espone:

- `load()`: restituisce lo stato salvato;
- `save(state)`: salva lo stato;
- `subscribe(cb)`: chiama `cb(state)` quando i dati cambiano altrove.

Con Firestore basta un adapter equivalente: un documento (es. `weddings/{id}`), `getDoc` per `load`, `setDoc` per `save` e `onSnapshot` per `subscribe`. Aggiungere Firebase Auth e regole che permettano l'accesso solo ai due account degli sposi. I PDF dei fornitori vanno spostati su Firebase Storage (`js/files.js`: `putFile` / `getFile` / `delFile`). La config web di Firebase non è segreta, ma le regole di sicurezza sì: vanno scritte prima di caricare dati.

## Struttura

```
index.html            shell dell'app
css/app.css           design system
js/app.js             routing e navigazione
js/store.js           stato, salvataggio (adapter) e migrazioni dei dati
js/files.js           PDF dei fornitori (IndexedDB)
js/model.js           calcoli (totali invitati, menù, budget, scadenze)
js/ui.js              icone, form, sheet, formattazione
js/views/*.js         una vista per sezione
private/              dati personali (ignorato da git)
```
