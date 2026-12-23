<p align="center"><img src="docs/brand/banner.png" alt="Cubicle: Every AI chat you have, in one office." width="860"></p>

<p align="center">
  <a href="https://github.com/ShakedBraimok/cubicle/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/ShakedBraimok/cubicle/actions/workflows/ci.yml/badge.svg"></a>
  <a href="https://github.com/ShakedBraimok/cubicle/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/ShakedBraimok/cubicle?color=7a5af5"></a>
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-2fd3a7"></a>
  <img alt="Platforms" src="https://img.shields.io/badge/platforms-macOS%20%C2%B7%20Linux%20%C2%B7%20Windows%20%C2%B7%20Web-ffd166">
</p>

# Cubicle

**Every AI chat you have, in one office.**

Other agent offices only watch coding agents in your terminal. Cubicle shows *every* conversation you have with AI: ChatGPT, Claude, Gemini, Perplexity and the rest on the web, plus Claude Code and Codex on your computer. Each one is a little character in a project room. You see at a glance who is waiting for you, who is working and who is done, and one click takes you back to the conversation.

No integrations to set up and no server: it works with links, so it supports every AI tool from day one, and your data stays on your machine.

![The office with the chat panel](docs/screenshots/office-chat.png)

- **Works with every LLM from day one:** it works with links, so it needs no integrations.
- **No server:** static files. Open `app/index.html`, or host it anywhere for free.
- **Your data stays with you:** everything is saved in your browser, with JSON export and import.
- **Bring in bots:** Claude Code and Codex sessions join by themselves in the desktop app. Claude.ai and ChatGPT chats come in from their data export (drop the ZIP on the office), and any other chat by its link.
- **Edit by chat:** pick Claude, Gemini or ChatGPT (through OpenRouter), bring your own key, and write things like "add this link to Research, it's waiting for me, give it an orange cap".
- **Your office, your design:** it starts empty. You add the rooms, pick the colours and design every character: body, eyes, accessories, or describe one and let the model draw it.
- **Furnish it:** plants, sofas, whiteboards, posters and more, from Settings or by asking the chat.
- **Find any session:** in the desktop app one search looks inside your Claude Code and Codex conversations, not only at their names, even those with no bot.
- **Desktop extras:** Claude Code and Codex sessions update their own status, a notification tells you when one needs you (opt-in), and Settings shows this month's tokens by room, tool and bot. Session files are only read, never sent.
- **A look per bot type:** ChatGPT, Claude, Gemini and other bots are detected from their links and each kind gets its own colour and emblem. No company logos are bundled; you can upload your own image per type.

| | | |
|---|---|
| ![Character editor](docs/screenshots/character-editor.png) | ![Bot types](docs/screenshots/bot-types.png) |
| ![An empty office, ready to design](docs/screenshots/empty-office.png) | ![Adding a bot from a link](docs/screenshots/add-bot.png) |
| ![Desktop: the plan built from local sessions](docs/screenshots/build-from-sessions.png) | ![Desktop: the office built from the plan](docs/screenshots/built-office.png) |
| ![Desktop: tokens this month by room, tool and bot](docs/screenshots/tokens.png) | ![A furnished room and its things in Settings](docs/screenshots/furniture.png) |

## Download

The website: **https://cubicle-ai.com/** (with a version you can [try in your browser](https://cubicle-ai.com/app/)).

The desktop app reads your Claude Code and Codex sessions on your computer and offers to build the office from them: one room per project, one bot per session, shown to you as a plan before anything is created.

| Computer | Download |
| --- | --- |
| Mac, Apple silicon (M1 and later) | [Cubicle-mac-arm64.dmg](https://github.com/ShakedBraimok/cubicle/releases/latest/download/Cubicle-mac-arm64.dmg) |
| Mac, Intel | [Cubicle-mac-intel.dmg](https://github.com/ShakedBraimok/cubicle/releases/latest/download/Cubicle-mac-intel.dmg) |
| Linux, any distribution | [Cubicle-linux-x86_64.AppImage](https://github.com/ShakedBraimok/cubicle/releases/latest/download/Cubicle-linux-x86_64.AppImage) |
| Ubuntu, Debian | [Cubicle-linux-amd64.deb](https://github.com/ShakedBraimok/cubicle/releases/latest/download/Cubicle-linux-amd64.deb) |
| Fedora, openSUSE | [Cubicle-linux-x86_64.rpm](https://github.com/ShakedBraimok/cubicle/releases/latest/download/Cubicle-linux-x86_64.rpm) |
| Linux on ARM | [AppImage](https://github.com/ShakedBraimok/cubicle/releases/latest/download/Cubicle-linux-arm64.AppImage) · [deb](https://github.com/ShakedBraimok/cubicle/releases/latest/download/Cubicle-linux-arm64.deb) · [rpm](https://github.com/ShakedBraimok/cubicle/releases/latest/download/Cubicle-linux-arm64.rpm) |
| Windows | [Cubicle-windows-x64-setup.exe](https://github.com/ShakedBraimok/cubicle/releases/latest/download/Cubicle-windows-x64-setup.exe), or [.msi](https://github.com/ShakedBraimok/cubicle/releases/latest/download/Cubicle-windows-x64.msi) for managed installs |

All versions are on the [Releases page](https://github.com/ShakedBraimok/cubicle/releases).

- **Mac:** the app is not notarized yet ([how to set it up](docs/MAC_SIGNING.md)), so the first launch shows *"Cubicle" cannot be opened because the developer cannot be verified*. Click OK, open **System Settings › Privacy & Security**, scroll down and click **Open Anyway** next to Cubicle. Or, after moving Cubicle to Applications, run `xattr -cr /Applications/Cubicle.app` once. After that it opens normally.
- **Linux AppImage:** `chmod +x Cubicle-linux-x86_64.AppImage`, then run it.
- **Windows:** the installer is not signed yet. If Windows shows *Windows protected your PC*, click **More info**, then **Run anyway**.

The session files are only read on your computer. Nothing is uploaded.

## Or run it in the browser

Open `app/index.html` in a browser. That's it. Click **Load demo office** to look around first. The browser version has everything except reading local sessions.

## Browser extension (trial)

The extension brings your ChatGPT, Claude and Gemini chats into the office by themselves. It is not in the Chrome Web Store yet; to try it in Chrome, Edge or Brave:

1. Download [cubicle-extension.zip](https://cubicle-ai.com/cubicle-extension.zip) and unzip it into a folder you will keep. (From the code: `npm run extension` makes the same thing in `_extension`.)
2. Open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked** and pick the `cubicle-extension` folder.
3. Open ChatGPT, Claude or Gemini (reload tabs that were already open), then click the Cubicle button in the toolbar.

It reads only the names, projects and links of your chats and whether the open one is still answering. It never reads messages, and everything stays in your browser. Its office is separate from the one on the website; move yours with Settings › Backup.

## Develop

```bash
npm install
npm run check       # lint, unit tests (Node) and browser tests (Playwright + Chromium)
npm run extension   # the browser extension, in _extension/
npm run dev         # the desktop app, with Rust and the Tauri system libraries installed
npm run build       # desktop packages for this computer, in src-tauri/target/release/bundle
```

`app/` is the whole interface, plain HTML, CSS and JavaScript with no build step. `src-tauri/` is the desktop shell (Tauri 2, Rust). Its only job beyond showing `app/` is the `local_sessions` command that reads `~/.claude/projects` and `~/.codex/sessions`. Rust tests: `cd src-tauri && cargo test`.

CI runs on every push and pull request: ESLint, unit and browser tests, `cargo fmt`, `cargo clippy`, Rust tests, a launch test of the real desktop app on Linux, and CodeQL security scanning.

## Release

```bash
npm run version 0.3.0       # sets the version in package.json, tauri.conf.json and Cargo.toml
# move the Unreleased notes in CHANGELOG.md under 0.3.0
git commit -am "Release 0.3.0"
git tag v0.3.0 && git push origin main v0.3.0
```

Pushing the tag, or running **Actions › Release › Run workflow** with *publish* ticked, starts [the release workflow](.github/workflows/release.yml). Run it with *publish* off for a trial build that publishes nothing. It runs the tests and builds on macOS (Apple silicon and Intel), Linux (x86_64 and ARM64) and Windows. Then it publishes a GitHub Release, with copies under fixed names so that `releases/latest/download/<name>` links always point at the newest version.

## How is this different?

The other agent offices (pixel-agents, agent-virtual-office, Claude-Office and friends) watch CLI coding agents through hooks. None of them can see the chats people have in ChatGPT, Claude.ai or Gemini on the web, and that is where most AI work happens. Cubicle starts from links, so it covers all of them, and reads local Claude Code and Codex sessions in the desktop app. See [docs/CONTEXT.md](docs/CONTEXT.md) for the full background and decisions.

## Screenshots

`node scripts/screenshots.js` (needs Playwright) rebuilds the images in `docs/screenshots/`.

## Contributing

Ideas, bug reports and pull requests are welcome. Start with [CONTRIBUTING.md](CONTRIBUTING.md). Please report security problems privately, as [SECURITY.md](SECURITY.md) explains. Everyone taking part follows the [Code of Conduct](CODE_OF_CONDUCT.md). Changes are listed in the [changelog](CHANGELOG.md).

## License

MIT. See [LICENSE](LICENSE).
