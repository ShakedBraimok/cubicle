# Contributing to Cubicle

Thanks for helping! Cubicle is small on purpose, so a few rules keep it that way.

## Before you start

- For anything bigger than a small fix, open an issue first so we can agree on the idea.
- Read [`docs/CONTEXT.md`](docs/CONTEXT.md): it explains the decisions behind the project (no server, links instead of integrations, the user designs the office).

## Set up

```bash
git clone https://github.com/ShakedBraimok/cucbile.git
cd cucbile
npm install
```

- **The web app** needs nothing else: open `app/index.html` in a browser.
- **The desktop app** needs [Rust](https://rustup.rs) and the [Tauri system libraries](https://v2.tauri.app/start/prerequisites/). Then `npm run dev`.

## Rules for the code

- `app/` is plain HTML, CSS and JavaScript with classic `<script>` tags. No framework, no bundler, no build step.
- Escape all user text before it goes into HTML or SVG (`OA.esc`).
- API keys stay in the user's browser and go only to their own provider.
- The UI is English only.
- Never add company logos; bot types use our own emblems.
- Desktop-only features go behind `window.__TAURI__`, so the browser version keeps working.
- Pure logic goes where it can be tested without a browser (see `app/plan.js`).

## Before you open a pull request

```bash
npm run check                 # lint, unit tests, browser tests
cd src-tauri
cargo fmt --check
cargo clippy --all-targets -- -D warnings
cargo test
```

CI runs all of these, plus a launch test of the desktop app. If you changed what the app looks like, run `node scripts/screenshots.js` and commit the new screenshots. Add a line to the `Unreleased` section of [`CHANGELOG.md`](CHANGELOG.md).

## Releases

Maintainers only: `npm run version X.Y.Z`, move the `Unreleased` notes in the changelog under the new version, commit, then push the tag `vX.Y.Z`. The release workflow tests, builds and publishes it.

## Code of conduct

This project follows the [Code of Conduct](CODE_OF_CONDUCT.md). By taking part you agree to it.
