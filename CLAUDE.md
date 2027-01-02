# CLAUDE.md — istruzioni per Claude Code

Progetto: PWA "Alan — cosa vuole?" (diario neonato: pappa, cacca, salute, momenti + sync). Committente: Fabio; la revisione di novembre 2026 che ha semplificato l'app è di Ilaria. Lingua UI: italiano.
Online su https://fravazzani12-hub.github.io/Alan/ (GitHub Pages dalla root del repo, branch `main`).

## Stack e vincoli
- HTML/CSS/JS vanilla, **nessuna build**, nessun framework, nessun bundler. Tutto deve aprirsi da file statici su GitHub Pages.
- ES5-style (function, var) nel codice app: gira anche su Safari vecchiotti. Niente moduli ESM, niente TypeScript.
- Dipendenze esterne solo via CDN già presenti in index.html (supabase-js 2.49.4 UMD, fissato; Google Fonts). Non aggiungerne senza motivo.
- Dati locali: IndexedDB (`js/app.js`, funzioni idbGet/idbPut/idbDel) con mirror localStorage. Non cambiare le chiavi (`alan-v2`, `alan.v2`) senza migrazione. Le foto dei Momenti stanno nello store `files` come `{buf,mime}`; lo store `audio` resta nello schema ma non si usa più.
- Chi registra (`who`) è il nome del profilo dell'utente loggato (`AlanSync.status().name`), mai un selettore in UI.
- **Tipi dismessi** (`cry`, `sleep`, `wake`, e i campi `prep`/`dur`/`pipi`): non si creano più e non si mostrano, ma le voci esistenti restano nell'archivio e nel cloud. Non scrivere codice che le cancelli.
- Sync: `js/sync.js` (Supabase). Ogni mutazione locale passa da `touched(e)` / `removed(e)` in app.js; le modifiche remote entrano da `mergeRemote(list)` e `mergeRemoteSettings(row)`. Mantieni questo contratto. Timestamp sempre ISO UTC con millisecondi (`_updated`).
- Segreti: nessuno nel repo. `js/config.js` contiene solo URL e chiave anon (pubblica); la sicurezza è nelle policy RLS di `supabase/schema.sql` (tabelle e bucket `cries`).

## Struttura
- `index.html` markup; `css/app.css` stile (token in :root, dark via prefers-color-scheme); `js/app.js` UI + percorsi a tap + diario + salute + diagnostica + aggiornamenti; `js/who.js` solo dati (LMS OMS maschi, non modificare a mano); `js/sync.js` sync; `sw.js` cache shell + aggiornamento con banner (a ogni release alza `VERSION` in sw.js, è l'unico numero da toccare: senza bump i telefoni restano sulla versione vecchia; niente `?v=` sugli asset); `supabase/schema.sql` schema (rieseguibile).
- Estensioni: js/predict.js, reminders.js, stats.js, report.js, svezzamento.js, momenti.js, note.js, noise.js si registrano su window.AlanExt (API in app.js, sezione estensioni) e non toccano app.js; ogni estensione ha la sua suite tests/<nome>.test.js e il suo blocco CSS delimitato in css/app.css.
- `gioco/` è un'app separata, "Alan — oggi giochiamo" (piano di gioco e tummy time, la usa Fabio), online su /Alan/gioco/: una sola pagina `gioco/index.html` con CSS e JS dentro, manifest e icone suoi, dati solo in localStorage (chiave `alan-piano-v1`, non cambiarla), nessun sync e nessun service worker. Non segue il vincolo ES5 e non entra in SHELL; `sw.js` la lascia passare alla rete. Le sue modifiche non richiedono il bump di VERSION. Richiedono invece di cambiare `BUILD` in `gioco/index.html` (data e ora): è così che i telefoni si accorgono della versione nuova senza aspettare la cache. `gioco/js/who.js` non è codice del gioco: serve solo a sbloccare i telefoni rimasti col service worker ≤ v35 (vedi il commento nel file), non toglierlo.
- `SPEC.md` è la fonte di verità su requisiti, dati, motore, sync e aggiornamenti: aggiornalo quando cambi formule, dati o flussi.

## Regole di lavoro
- Prima di toccare norme, contesto o previsioni leggi SPEC.md §3 e §9.1.
- **Apertura**: niente che arrivi da internet può ritardare il primo disegno (SPEC.md §5). Il font è non bloccante, supabase-js è `async` e il sync si aggancia dopo. Non aggiungere `<script>` o `<link>` esterni bloccanti.
- UI: solo tap, target ≥ 44 px, un'idea per schermata, nessuna tastiera se non per i ml e l'accesso. Due tap dal pulsante in Home al salvataggio: non aggiungere passaggi ai percorsi Pappa e Cacca. Non introdurre form lunghi. I pulsanti che aspettano la rete usano `busy(btn, on, label)`.
- Salute: il percentile è un calcolo sulle tabelle OMS, mai un giudizio ("va bene", "è poco"); le tappe vaccinali sono suggerimenti, le date le fissano ASL e pediatra. Non aggiungere soglie o consigli clinici oltre alle bandiere rosse esistenti.
- Non scrivere copy diagnostico. Le bandiere rosse in "Altro" sono testo fisso: non ammorbidirle, non ampliarle senza fonte pediatrica.
- Non committare audio o dati reali.
- Test: `sh tests/check.sh` (sintassi + `tests/*.test.js` in Node con lo stub DOM di `tests/stub.js`). Estendi le suite invece di testare a mano; ogni suite deve restare eseguibile con `node tests/<nome>.test.js`.
- Commit piccoli, messaggi in italiano.
