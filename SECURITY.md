# Security policy

## Supported versions

Security fixes go into the latest release only.

## Reporting a vulnerability

Please **do not open a public issue**. Report it privately with GitHub's
[private vulnerability reporting](https://github.com/ShakedBraimok/cubicle/security/advisories/new)
(Security tab › Report a vulnerability). Include the steps to reproduce it and what an attacker could do.

You will get an answer within 7 days. Once a fix is released, you will be credited unless you prefer not to be.

## What Cubicle does with your data

Good places to look for problems:

- **API keys** are stored in the app's local storage and sent only to the provider they belong to (Anthropic, Google, OpenRouter).
- **Office data** (rooms, bots, links, notes) stays in local storage on your computer. There is no Cubicle server.
- **The desktop app** reads Claude Code (`~/.claude/projects`) and Codex (`~/.codex/sessions`) session files to suggest an office. It reads a title, folder and time from each, and nothing is sent anywhere.
- **User text** is escaped before it is shown, and uploaded emblem images must be `data:image/` URLs.
