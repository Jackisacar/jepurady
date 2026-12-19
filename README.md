# Jepurady

Browser-based trivia host with LaTeX math and images. React + TypeScript + Vite; everything is stored locally in the browser (IndexedDB). No server.

## Run locally
```
npm install
npm run dev        # http://localhost:5173
npm test           # unit tests (parser, scoring, import/export)
npm run build      # type-check + production build into dist/
npm run preview    # serve dist/ at http://127.0.0.1:4173
```

## Use
- **Games** screen: new game, "Try the sample game", import/export JSON, duplicate, delete.
- **Editor**: rounds, categories, clues (any count, any point value), final rounds. Up/down buttons reorder everything. Text supports `$inline$` and `$$display$$` LaTeX; toolbar inserts fractions, exponents, roots, matrices. Add images via file picker, drag-and-drop or paste; images split text at the caret.
- **Host**: board, clue view with hidden answer, per-team award/deduct, bonus/adjustment with note, history, undo, wagered or flat final rounds, "New session" to reset scores only.

## Deploy to GitHub Pages
`vite.config.ts` uses `base: './'`, so the build works under any repo subpath.
1. Push this folder to a GitHub repository (branch `main`).
2. Repo Settings → Pages → Source: **GitHub Actions**.
3. `.github/workflows/deploy.yml` runs tests + build and publishes `dist/` on each push to `main`.
