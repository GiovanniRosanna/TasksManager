# Party Pooper · Timeline e gestione task

Sito statico del team, senza build e senza server:

| File | Cosa fa |
|---|---|
| `index.html` | **Timeline**: la vista generale, in sola lettura |
| `tasks.html` | **Gestione task**: bacheca, elenco milestone, team, modifica e salvataggio |
| `data.json` | Tutti i dati (milestone, sotto-task, persone) |
| `assets/` | Stile e codice JavaScript in comune |
| `.nojekyll` | Dice a GitHub Pages di pubblicare i file così come sono |

Password d'accesso: `partypoopers` (si cambia in `assets/core.js`, riga `const PASSWORD`).
La password è solo un cancello per chi capita sul link: non protegge davvero i dati, perché in un repository pubblico chiunque può leggere `data.json` e il codice.

---

## 1. Pubblicare il sito con GitHub Pages

Riferimento: https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site

1. **Crea il repository.** Su GitHub, in alto a destra **+** → **New repository**.
   - Owner: il tuo account. Nome: per esempio `PartyPooper-Timeline`.
   - Visibilità: **Public**. Con l'account gratuito GitHub Pages funziona solo sui repository pubblici (serve GitHub Pro per uno privato, e anche in quel caso il sito resta raggiungibile da chiunque abbia il link).
   - Lascia **vuoto**: niente README, .gitignore o licenza (così il primo caricamento non va in conflitto).
   - **Create repository**.
2. **Carica i file**, in uno dei due modi:
   - *Dal browser:* nella pagina del repository vuoto clicca **uploading an existing file**, trascina tutto il contenuto della cartella (compresa la cartella `assets` e il file `.nojekyll`), poi **Commit changes**.
     Se `.nojekyll` non si vede perché è nascosto, non è grave: il sito funziona lo stesso.
   - *Da terminale:*
     ```bash
     cd PartyPooper-Timeline
     git remote add origin https://github.com/<tuo-utente>/PartyPooper-Timeline.git
     git branch -M main
     git push -u origin main
     ```
3. **Attiva Pages.** Nel repository: **Settings** → **Pages** (sezione *Code, planning, and automation*) →
   *Build and deployment* → Source: **Deploy from a branch** → Branch: **main**, cartella **/ (root)** → **Save**.
4. Dopo 1–10 minuti in cima alla stessa pagina compare **Visit site**. L'indirizzo è
   `https://<tuo-utente>.github.io/PartyPooper-Timeline/`: è il link da mandare al team.

## 2. Salvare le modifiche fatte dal sito

Le modifiche fatte in **Gestione task** restano in una bozza nel browser finché non le salvi (menu **Salva ▾**).

**Opzione A, senza configurare niente:** *Scarica data.json*, poi nel repository apri `data.json` → icona matita oppure *Add file → Upload files* → carica il nuovo file → **Commit changes**.

**Opzione B, salvataggio diretto (consigliata per chi aggiorna spesso):**
1. Su GitHub: foto profilo → **Settings** → **Developer settings** → **Personal access tokens** → **Fine-grained tokens** → **Generate new token**.
   - Repository access: **Only select repositories** → `PartyPooper-Timeline`.
   - Permissions → Repository permissions → **Contents: Read and write**.
   - Genera e copia il token (`github_pat_…`).
2. Sul sito, **Gestione task** → **Salva ▾** → **Impostazioni GitHub…** → incolla il token e il tuo nome.
   Owner e repository si compilano da soli perché il sito sta su `github.io`.
3. Da lì in poi **Salva su GitHub** aggiorna `data.json` nel repository e tutti vedono la nuova versione ricaricando la pagina.

Note:
- Il token resta solo nel browser di chi lo inserisce. Non va mai scritto nei file del repository.
- Chi deve salvare dal sito deve essere **collaboratore** del repository (Settings → Collaborators) e avere un suo token.
- Se due persone salvano insieme, la seconda riceve un avviso invece di sovrascrivere il lavoro dell'altra.
- Chi non ha il token vede comunque sempre la versione aggiornata.

## 3. Struttura di data.json

- `members`: persone (`id`, `name`, `role`, `departments`)
- `departments`: corsie della timeline (`general`, `design`, `programming`, `art`)
- `milestones`: blocchi della timeline
  - `title`, `department`, `start`, `end` (formato `AAAA-MM-GG`), `status`, `assignees`, `description`
  - `key: true` = build/consegna (linea rossa su tutta la timeline)
  - `tasks`: sotto-task con gli stessi campi
- Stati possibili: `todo`, `doing`, `blocked`, `done`

## Provarlo in locale

Aprendo `index.html` con un doppio clic il browser non lascia leggere `data.json`: la pagina chiede di aprirlo a mano.
Per vederlo come online: `python3 -m http.server` nella cartella e poi `http://localhost:8000`.
