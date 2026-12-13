# Cubicle

Your AIs' cubicles: an open-source, game-like office for all your AI conversations. Every chat, in ChatGPT, Claude, Gemini, Claude Code or anything else with a link, is a little character in a project room. You see at a glance who is waiting for you, who is working and who is done, and one click takes you back to the conversation.

![The office with the chat panel](docs/screenshots/1-office-chat.png)

- **Works with every LLM from day one:** it works with links, so it needs no integrations.
- **No server:** static files. Open `app/index.html`, or host it anywhere for free.
- **Your data stays with you:** everything is saved in your browser, with JSON export and import.
- **Edit by chat:** pick Claude, Gemini or ChatGPT (through OpenRouter), bring your own key, and write things like "add this link to Content Creation, it's waiting for me, give it an orange cap".
- **Design your characters:** body, colour, eyes and accessories, or describe one and let the model draw it.

| | |
|---|---|
| ![Character editor](docs/screenshots/2-character-editor.png) | ![Adding a bot from a link](docs/screenshots/3-add-bot.png) |

## Run it

Open `app/index.html` in a browser. That's it.

## Why links and not integrations?

The other agent offices (pixel-agents, agent-virtual-office, Claude-Office and friends) watch CLI coding agents through hooks. None of them can see the chats people have in ChatGPT, Claude.ai or Gemini on the web. See [docs/CONTEXT.md](docs/CONTEXT.md) for the full background and decisions.

## Screenshots

`node scripts/screenshots.js` (needs Playwright) rebuilds the images in `docs/screenshots/`.

## License

MIT. See [LICENSE](LICENSE).
