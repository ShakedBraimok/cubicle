# Cubicle

Read `docs/CONTEXT.md` first: it holds the idea, the decisions and the open questions.

## Rules for this codebase

- No server and no build step. Plain HTML, CSS and JavaScript in `app/`, loaded with classic `<script>` tags so `app/index.html` works when opened straight from disk.
- All state lives in one object saved to localStorage (`cubicle.v1`). Keep old saved data loading when the shape changes.
- User text (names, notes, links) is always escaped before it goes into HTML or SVG.
- API keys stay in the user's browser and are sent only to the provider they belong to.
- Everything in the project is English only: UI, code, docs, commit messages and images (screenshots included). The UI is left-to-right.
- The office starts empty: rooms, colours and characters are the user's to design. Sample content lives only in the demo office (Settings › Load demo).
- Bot types (ChatGPT, Claude, Gemini...) are found from the link and each has a colour and an emblem. Never ship company logos; users may upload their own image per type.
- The office look is our own. Do not copy other agent-office designs.
- The desktop app (`src-tauri/`, Tauri 2) wraps `app/` unchanged. Anything desktop-only goes behind `window.__TAURI__` so the browser version keeps working. The Rust side only reads local session files and never sends them anywhere.
- The browser extension (`extension/`) wraps `app/` unchanged; `npm run extension` puts it together in `_extension/`. Anything extension-only in `app/` goes behind `ext`. It reads chat names, links and working state only, never messages, and sends nothing anywhere.
- Pure logic goes where it can be tested without a browser (like `app/plan.js`). Before pushing: `npm run check` (lint, unit, browser tests), and in `src-tauri/` `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`, `cargo test`. CI runs the same.
- Every user-facing change gets a line under Unreleased in `CHANGELOG.md`. Versions are changed only with `npm run version X.Y.Z`. A release is a pushed `vX.Y.Z` tag, which builds and publishes the GitHub Release.
- Brand images all come from `assets/logo.svg`. After changing it, run `node scripts/brand.js`, then `npx tauri icon assets/icon.png -o src-tauri/icons` (delete the android and ios folders it makes).
- The landing page is `site/` (plain HTML and CSS, same look as the app). `node scripts/build-site.js` puts it together with `app/` (served at `/app/`) and the screenshots in `_site/`, and `.github/workflows/pages.yml` publishes that to GitHub Pages on every push to main, served at https://cubicle-ai.com (custom domain set in the repo's Pages settings). Download links use the fixed names from `scripts/fixed-names.sh`; a unit test checks them.
- Screenshots for the README live in `docs/screenshots/` and are made with `scripts/screenshots.js`.
