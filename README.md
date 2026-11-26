# AMATYA: Personal OS

A free, phone-first personal AI operating system. Dark HUD design with a saffron sun core.

- **₹0 to run:** uses Google's free Gemini API tier and the browser's built-in voice.
- **Private memory:** ledger, tasks, projects, goals, decisions and lessons are stored on your phone, not in this repo. Export backups from SYS.
- **AI writes to memory:** AMATYA updates your memory itself, appending action lines such as `<<ACT {"op":"ledger",...}>>`.
- **Commands:** `/daily /dashboard /finance /business /decide /warroom /study /learn /ideas /audit /weekly /review /memory /ceo /research`

## Setup (phone only)
1. GitHub → repo **Settings → Pages → Source: GitHub Actions**.
2. Actions tab → "Deploy AMATYA to GitHub Pages" → Run workflow.
3. Open `https://revigenforge.github.io/Amatya.AI/` in Chrome → ⋮ → **Add to Home screen**.
4. Get a free key at aistudio.google.com → **Get API key**. Paste it in **SYS**, then tap SAVE & TEST.

## Files
`app/index.html` (layout) · `app/style.css` (theme) · `app/app.js` (brain, memory, voice) · `app/sw.js` (offline) · `.github/workflows/pages.yml` (deploy)
