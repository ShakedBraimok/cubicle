# Changelog

All notable changes to Cubicle are listed here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.2.0] - 2026-12-23

### Added

- Settings › Backup can save your office to a file, which Import takes as it is, for example to move an office between the website and the extension. Importing a file that isn't a Cubicle backup now says so.
- The browser tab shows how many bots need you.
- Desktop: the search box looks inside your Claude Code and Codex conversations, not only at their names, and shows the words it found. It also finds sessions that have no bot, and a click copies the command that resumes them. The files are read on your computer and nothing is sent anywhere.
- **Browser extension (first trial version, not in the Chrome Web Store yet):** chats from ChatGPT, Claude and Gemini come into the office by themselves. The first time, it offers to build the office from them; after that a chat you open takes a desk in its project's room, and turns to Working and Done while its tab is open. Projects come in too, from ChatGPT, Claude and Claude Code on the web: each becomes a room with a bot that opens it, and its chats move there once Cubicle has seen the project or the chat open. It reads only chat names, projects, links and whether an answer is being written, never the messages, and sends nothing anywhere.
- The website has a section for the browser extension, with a download and installation steps, and its answers about web chats are up to date.
- One search box over every chat in the office, by name, room, tool or note. In the extension it also finds chats that have no bot yet.
- **Bring in bots**, a new button in the header and on the empty office: one place that shows how every kind of chat joins the office. Claude.ai and ChatGPT chats come in from the data export each one gives you (drop the ZIP on the dialog or anywhere on the office); each chat becomes a bot that opens it. The export is read in your browser and never uploaded.
- Desktop: Claude Code and Codex sessions now come in by themselves. On the first run the office offers to build itself from your sessions; after that, a new session takes a desk in its project's room on its own, and one from a project with no room yet waits at the door (a button in the header). A session bot you delete stays out.
- Things for your rooms: plants, lamps, sofas, bookshelves, coffee machines, water coolers, beanbags, whiteboards, posters and clocks. Add them in Settings › Rooms or ask the office chat ("put a plant and a whiteboard in Research"). The demo rooms come furnished.
- Desktop: an opt-in notification when a bot from your sessions turns to "Needs you" (Settings › Tell me when a bot needs me).
- Desktop: tokens used this month by Claude Code and Codex sessions, by room, by tool and by bot, in Settings and on each bot. Counted from the session files on your computer; nothing is sent anywhere.

### Fixed

- Big offices: rooms after the ninth were drawn far away from the rest, and in a room with more than 16 bots the others stood outside its walls. Rooms now fill a square, and a crowded room fits its bots inside. Past 36 it draws the ones that need you and the newest, says how many more there are, and the list below still has them all.
- Bringing in the same export twice no longer offers chats that already have a bot.
- A room built from a project keeps receiving its new sessions after you rename it.
- You can now leave the demo office: a bar above the office (and Settings › Backup) has Exit demo, which brings back the office you had before loading the demo, keeps anything you added while trying it, and removes the sample rooms and bots. Loading the demo no longer wipes your office.
- Sofas in lounge rooms were drawn black.
- Deleting a room was hard to find and happened at once, taking its bots with it. Open a room and press Delete room (also in Settings › Rooms, or ask the chat): it asks first, and lets you move the room's bots to another room or delete them too.

### Changed

- The website moved to https://cubicle-ai.com, and the repository is now github.com/ShakedBraimok/cubicle (old links redirect).
- Mac signing needs five secrets instead of six: the signing identity is read from the certificate. Release notes say the Mac app is signed and notarized once it is, instead of the steps for opening an unsigned app.

## [0.1.3] - 2026-12-14

### Changed

- New sample projects in the demo office, the website and the screenshots: a recipe app, a trip to Japan and a band website.

### Added

- A website with downloads for every computer and a version you can try in the browser, published to GitHub Pages from `site/`. Its hero is a live office drawn by the app's own code, where characters change status and notifications pop up; it also has a character maker, feature tabs that play by themselves, and a GitHub button.

## 0.1.2 - 2026-12-14

Releases 0.1.0 to 0.1.2 were withdrawn; 0.1.3 includes everything below.

### Fixed

- The office chat could change the status of a bot that follows a local session. That status now always comes from the session; the chat still changes everything else.
- The Windows download links in the README pointed at files the release did not make. The release now carries `Cubicle-windows-x64-setup.exe` and `Cubicle-windows-x64.msi`, and a test checks every download link against the release.

## 0.1.1 - 2026-12-14

### Added

- **Windows** installer.
- **Works with** row on the empty office, and a filter by AI tool (with counts) above the bot list, to show that Cubicle is for every AI chat.
- **Automatic status** for bots built from your sessions: Cubicle reads the end of each session file and shows Working while the model or a tool runs, Needs you when it asks a question, waits for a tool approval or ends its turn with a question, and Done when the turn is over. It refreshes every 15 seconds and re-reads only files that changed. The status picker is gone from New bot; chats added by link keep a manual status in the Bot tab until they can be followed.
- The Mac app is ad-hoc signed, and the release workflow signs and notarizes it once Apple Developer secrets are set ([guide](docs/MAC_SIGNING.md)).

### Fixed

- Panels and dialogs were see-through in the Mac app on macOS versions with an older Safari engine.
- Outlines were almost invisible in dark mode.
- Codex: injected `AGENTS.md` instructions are no longer used as a session title, and ChatGPT project folders get a readable room name.

### Changed

- The desktop app id is now `dev.cubicle.desktop` (it ended in `.app`, which clashes with macOS bundles). An office made in 0.1.0's desktop app does not carry over: copy it first with Settings › Backup › Copy JSON, then Import it.
- README screenshots have new file names, so GitHub no longer shows old cached copies.
- Clearer steps for opening the unsigned Mac app on macOS 15 and later (Privacy & Security › Open Anyway).

## 0.1.0 - 2026-12-14

The first release.

### Added

- **The office:** an isometric office with a room per project and a character per AI conversation, showing who needs you, who is working, what is scheduled and what is done. One click opens the conversation.
- **Your design:** the office starts empty. Add rooms with four styles and any colour, and design every character (body, eyes, accessory, colour).
- **Bot types:** ChatGPT, Claude, Claude Code, Codex, Gemini, Grok, Perplexity and Copilot are detected from the link, each with its own colour and emblem. You can upload your own image per type.
- **Edit by chat:** ask Claude, Gemini or ChatGPT (through OpenRouter) to change the office, with your own API key.
- **Desktop app for macOS and Linux:** reads your Claude Code and Codex sessions on your computer and shows a plan (a room per project, the newest sessions) before building the office. Bots linked to a session keep their status up to date.
- **Web version:** open `app/index.html`, no server needed.
- Backup and restore as JSON, a demo office, light and dark themes, and a phone layout.

[Unreleased]: https://github.com/ShakedBraimok/cubicle/compare/v0.2.0...HEAD
[0.2.0]: https://github.com/ShakedBraimok/cubicle/compare/v0.1.3...v0.2.0
[0.1.3]: https://github.com/ShakedBraimok/cubicle/releases/tag/v0.1.3
