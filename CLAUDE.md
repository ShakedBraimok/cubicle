# Cubicle

Read `docs/CONTEXT.md` first: it holds the idea, the decisions and the open questions.

## Rules for this codebase

- No server and no build step. Plain HTML, CSS and JavaScript in `app/`, loaded with classic `<script>` tags so `app/index.html` works when opened straight from disk.
- All state lives in one object saved to localStorage (`cubicle.v1`). Keep old saved data loading when the shape changes.
- User text (names, notes, links) is always escaped before it goes into HTML or SVG.
- API keys stay in the user's browser and are sent only to the provider they belong to.
- The UI is in Hebrew and right-to-left; product and project names may be English.
- The office look is our own. Do not copy other agent-office designs.
- Screenshots for the README live in `docs/screenshots/` and are made with `scripts/screenshots.js`.
