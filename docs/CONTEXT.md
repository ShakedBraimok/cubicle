# Cubicle: project context

This file records how the project started and what has been decided. It is a summary of the founding conversation (13 December 2026), so that anyone, human or agent, can pick up the work.

## The idea

An open-source, game-like "office" that shows all your AI conversations and agents as characters in rooms, one room per project. Each character links to the conversation it stands for (ChatGPT, Claude, Gemini, Claude Code, or any other link), and shows its status: waiting for you, working, scheduled, or done.

It started from seeing Grok's "Grok Bot Office" (grokhouse.dev), an isometric office of bots. We built our own design first, as a private Claude artifact for the founder's own projects, and decided ours looks better and should become an open-source project.

## What makes it different

Every open-source "agent office" we found watches CLI coding agents only, through hooks or local session files:

| Project | Agents | Notes |
|---|---|---|
| pixel-agents-hq/pixel-agents | Claude Code (others on roadmap) | ~10.7k stars, VS Code extension + `npx pixel-agents` |
| KbWen/agent-virtual-office | Claude Code, Codex, Gemini CLI, Antigravity | hooks, HTTP status API, team-hosting guide |
| W17ant/Claude-Office | Claude Code (+ experimental others) | local server, LAN/phone mode |
| bas3line/agent-office | Claude Code, Codex, Cursor, opencode... | reads local transcripts, can run agents in sandboxes |
| bilkamal/agentorium | any workflow via SDK events | for apps built on LLM APIs |

None of them can show conversations in ChatGPT, Claude.ai or Gemini on the web, which is where most people work. Cubicle fills that gap by working with **links**, so it supports every LLM from day one with no integration at all.

## Decisions

1. **No server at all.** Static HTML, CSS and JS. Open the file, or host it for free (for example on GitHub Pages). This is simpler than Cabinet (hilash/cabinet), which runs a local Next.js server and a daemon wrapped in Electron because it runs agents and writes files. Cubicle does neither.
2. **Data stays in the browser** (localStorage), with export and import of a JSON file.
3. **UI only, with links to the relevant conversations.** Status is set by hand or through the chat.
4. **Edit the office by chat.** A chat panel where the user picks their LLM (Claude, Gemini, ChatGPT...) and writes things like "add this link to Research, it's waiting for me, give it an orange cap". The model answers with a fixed set of actions (add bot, update bot, add room...) that the app applies.
5. **Design your own characters.** Body shape, colour, eyes and an accessory, chosen in an editor or described to the LLM.
6. **Bring your own key.** The user's API key is stored only in their own browser and goes straight to the provider.
7. **Original look.** Do not copy the Grok Bot Office design.
8. **English only.** The whole UI is in English, left to right.
9. **The user designs the office.** It starts empty: rooms, colours and characters are all the user's choice. A demo office can be loaded from the empty screen or Settings.
10. **A look per bot type.** Each kind of chat (ChatGPT, Claude, Claude Code, Gemini, Grok, Perplexity, Copilot, Other) is detected from its link and gets its own colour and emblem. Cubicle ships no company logos, since those are trademarks; users can upload their own image per type, stored only in their browser.
11. **A desktop app, built from the same page.** Tauri 2 wraps `app/` as it is: no local server, no Electron. The desktop adds one thing, the Rust command `local_sessions`. It reads the Claude Code (`~/.claude/projects`) and Codex (`~/.codex/sessions`) session files and returns a short summary of each: title, project folder, time, status and resume command. Nothing leaves the computer. The browser version keeps working without it.
12. **Show a plan before building.** "Build from my sessions" groups sessions by project folder and shows the rooms to be made, each with its newest sessions. The user ticks rooms and picks how many bots per room, and only then is the office built. A later scan offers only sessions that are not in the office yet, and bots linked to a session get their status refreshed (see 18).
13. **Linux is a first-class target.** Every release ships AppImage, .deb and .rpm for x86_64 and ARM64, next to the macOS .dmg (Apple silicon and Intel) and a Windows installer (added in 0.1.1 on request; CI runs the Rust tests on Windows, and the installer is unsigned, so SmartScreen warns once).
14. **A release is a GitHub Release.** Pushing a `v*` tag runs the tests, builds every platform and publishes a GitHub Release. Each file is also uploaded under a fixed name (for example `Cubicle-mac-arm64.dmg`), so a landing page can link to `releases/latest/download/<name>` and never needs updating.
15. **A professional open-source setup.** CI on every push and pull request: ESLint, unit tests (Node), browser tests (Playwright, with the LLM and the desktop bridge mocked), Rust fmt, clippy and tests, and a launch test of the real desktop app under a virtual display. CodeQL scans for security problems, Dependabot keeps dependencies current, and the repo has CONTRIBUTING, a Code of Conduct, SECURITY, a CHANGELOG, issue and PR templates. A release can be tried first: running the release workflow by hand builds every platform without publishing.

16. **Motto: "Every AI chat you have, in one office."** It names what sets Cubicle apart: other agent offices only show coding agents in the terminal, Cubicle shows every AI conversation. The README opens with that difference; the landing page will tell the full story.
18. **Status is read, not chosen.** For bots from local sessions the status comes from the session file, never from the user. Claude Code: the last main-conversation entry. A user entry (prompt or tool result) means Working; an assistant tool call means Working for 10 minutes, then Needs you (probably an approval prompt), then Done after a day; AskUserQuestion or ExitPlanMode means Needs you; a finished turn ending in a question means Needs you for 7 days, otherwise Done; an interruption means Done. Codex logs turn start, end and abort, but not approval requests, so an open turn is treated like a running tool. Only the last 64KB of a file is read (up to 1MB if that holds no turn), and only changed files are read again; the app polls every 15 seconds. Chats added by link have no such source yet, so their status stays manual.
17. **The logo.** A bot sitting in its own isometric cubicle, with a status board on the wall in the three status colours (needs you, working, done) and a speech bubble that says it is working. Everything comes from `assets/logo.svg`, and `node scripts/brand.js` renders the app icon source, the README banner and the GitHub social preview from it.
19. **Cubicle stays read-only.** It shows the state of every chat but never sends anything to an agent; to act, the user clicks the bot and opens its chat. What it adds on top is read from the same files: an opt-in desktop notification when a session bot turns to Needs you, and tokens by month (Claude Code: input + cache writes + output, once per message id; Codex: the last_token_usage of each token_count event, input minus cached + output). Only the new part of a growing file is read for tokens.

20. **Chats come in by themselves wherever they can.** Founder's ask (15 Dec 2026): connecting should be automatic, and where it can't be, one clear button in the office's own words. How each kind joins now:
    - Claude Code and Codex (desktop): automatic. The first run offers the build plan; a new session (changed since the office last looked) whose project already has a room joins it without asking; one from a new project waits "at the door" in the header until the user lets it in. Deleted session bots are remembered (`state.gone`) and stay out. This keeps decision 12: new rooms are never made without the plan.
    - Claude.ai and ChatGPT: no way for another page to list your chats (no public API, no CORS, no session sharing), so they come in from the data export each one gives you (Claude: Settings › Privacy › Export data; ChatGPT: Settings › Data controls › Export data). `app/imports.js` reads the ZIP's `conversations.json` in the browser and the same plan dialog builds rooms from it. Each bot keeps the chat id in `chat` and opens `claude.ai/chat/<uuid>` or `chatgpt.com/c/<id>`; its status stays manual.
    - Gemini, Grok, Perplexity, Copilot and anything else: one link at a time.
    All of these live behind one header button, **Bring in bots**, a "front desk" dialog.

21. **A browser extension brings in the web chats.** (Chosen 23 Dec 2026, after market research; trial version, not published.) `extension/` reads the sidebar and the open chat on chatgpt.com, claude.ai and gemini.google.com: names, projects, links, and whether an answer is being written. It never reads messages, never clicks or sends, never calls the sites' own APIs, and skips temporary and incognito chats.
    - `npm run extension` puts it together in `_extension/` with `app/` unchanged as its office page. Anything extension-only in `app/` sits behind `ext` in `app/app.js`; the pure logic is in `app/web.js` and `extension/merge.js`.
    - It follows decisions 12 and 20: the first look offers the plan, then a chat the user *opens* joins its room or waits at the door. Chats only listed in a sidebar are found by the search but don't flood the office.
    - Projects (added after the founder's first try, 23 Dec 2026): every project in a sidebar or on the projects page is an entry of its own (`isProject`), so it can become a room before any of its chats are known. Claude's sidebar doesn't say which project a chat is in; that is learned from an opened-up project in the sidebar, the project's page, or the open chat's link back to its project. Claude projects are at `/project/`, `/cowork/project/` and, for Claude Code, `/code/project/`.
    - Status: Working while the site shows an answer being written, Done when it ends or its tab goes quiet for 3 minutes. A status set by hand stays until the chat works again.
    - All site selectors are in `extension/read.js`. They came from other open-source extensions and are tested on local copies, so they can break when a site changes.
    - Known risk: OpenAI's terms forbid extracting data automatically. Reading only what is on screen lowers that risk but does not remove it; check again before publishing in a store.
    - Not done: talking to the desktop app, reading message text for search, and store publishing.

22. **Search looks inside conversations, on the desktop first.** (23 Dec 2026; second on the market research's list.) The Rust command `search_sessions` finds sessions whose messages hold every word, in any order, and returns a short piece of text around them. It reads what the user and the model wrote, not tool output, sub-agents or injected context. The text is kept in memory only and never written anywhere, so the first search after a start is the slow one. Exports are not searched yet: their text is too big for localStorage, so that needs a decision about where to keep it.

## Calling LLMs from the browser (checked 13 Dec 2026)

| Provider | Direct browser call | How |
|---|---|---|
| Anthropic (Claude) | Yes, tested: preflight returns `access-control-allow-origin: *` | header `anthropic-dangerous-direct-browser-access: true` |
| Google (Gemini) | Yes, tested: preflight allows `content-type, x-goog-api-key` | `x-goog-api-key` header |
| OpenAI (ChatGPT) | Not reliably: forum reports say browser calls fail CORS; could not test directly | use OpenRouter (supports browser calls) for GPT models, or the desktop wrapper later |

## Lessons from Cabinet (hilash/cabinet)

Built in public by Hila Shmuel: a Show HN post (reported 374 stars in two days, about 2.3k now), downloadable Mac and Windows apps with a self-updater, and a Discord where contributors talk before coding. Worth copying: launch on Show HN, a clear README with screenshots, a community channel, small first releases.

## MVP scope

1. The office: rooms per project, characters, statuses, links.
2. Manual editor: add, edit and remove rooms and bots.
3. Chat panel with a provider picker that edits the office through actions.
4. Character editor.
5. Later: optional live status from Claude Code hooks, or from agent-virtual-office's status API.

## Name

The working name was OfficeAI, dropped because it suggests Microsoft Office. open-space.ai was also dropped: OpenSpace (openspace.ai) is an existing company. The project is now **Cubicle**, published at github.com/ShakedBraimok/cubicle.

## Open questions

- Mac signing and notarisation need an Apple Developer account ($99 a year); the steps are in `docs/MAC_SIGNING.md` and the release workflow signs as soon as the secrets exist. Until then the Mac app is ad-hoc signed and shows a Gatekeeper warning on first open.
- The Mac app renders with the system's Safari engine, which can be old. Avoid newer web features (a unit test checks for the known ones).
- Landing page: planned by the user, linking to the fixed-name downloads.
- The name: another open-source agent office called Cubicle (caglarutkuguler/cubicle, since September 2026) exists. Decide before publishing the extension in a store.
- Reading Claude.ai and ChatGPT conversations live (status, new chats without a fresh export): possible later by signing in inside the desktop app. Exports are supported since decision 20.
- Art style: the current look stays for now (decided 14 Dec 2026). Rather than redrawing everything, people will later restyle characters, rooms and furniture themselves by asking the LLM they already connect in Settings, so the work runs on their own tokens, not the project's.
- Final default models per provider (the user can always change them in settings).
