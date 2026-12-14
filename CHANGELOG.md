# Changelog

All notable changes to Cubicle are listed here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Changed

- Clearer steps for opening the unsigned Mac app on macOS 15 and later (Privacy & Security › Open Anyway).

## [0.1.0] - 2026-12-14

The first release.

### Added

- **The office:** an isometric office with a room per project and a character per AI conversation, showing who needs you, who is working, what is scheduled and what is done. One click opens the conversation.
- **Your design:** the office starts empty. Add rooms with four styles and any colour, and design every character (body, eyes, accessory, colour).
- **Bot types:** ChatGPT, Claude, Claude Code, Codex, Gemini, Grok, Perplexity and Copilot are detected from the link, each with its own colour and emblem. You can upload your own image per type.
- **Edit by chat:** ask Claude, Gemini or ChatGPT (through OpenRouter) to change the office, with your own API key.
- **Desktop app for macOS and Linux:** reads your Claude Code and Codex sessions on your computer and shows a plan (a room per project, the newest sessions) before building the office. Bots linked to a session keep their status up to date.
- **Web version:** open `app/index.html`, no server needed.
- Backup and restore as JSON, a demo office, light and dark themes, and a phone layout.

[Unreleased]: https://github.com/ShakedBraimok/cucbile/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/ShakedBraimok/cucbile/releases/tag/v0.1.0
