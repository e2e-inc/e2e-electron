# e2e-electron

A Slack clone built with Electron. There is no real server: the backend is mocked in the main process and the UI talks to it over IPC.

<picture>
  <source media="(prefers-color-scheme: light)" srcset="docs/screenshot-light.png">
  <img src="docs/screenshot.png" alt="The #engineering channel with a thread open on Ada's message about Electron support">
</picture>

## Run it

```sh
npm install
npm start
```

It runs on macOS, Windows, and Linux.

## Test it

The end-to-end tests use [e2e](https://e2e.com) with the [Electron engine](https://e2e.com/docs/electron). It launches the app, drives its window, and quits it after each test:

```sh
npx e2e run
```

- `tests/slack.e2e.ts` uses locators only, so it needs no model.
- `tests/agent.e2e.ts` uses an agent step. It runs when `AI_GATEWAY_API_KEY` is set, and is skipped otherwise.

The config turns off the simulated activity (see below), so every run sees the same screens.

Electron support in e2e is experimental, so `@e2e-dev/electron` is pinned to an exact version.

### On Windows

You need Node.js 22.22 or newer. On a clean Windows install, also install the [Microsoft Visual C++ Redistributable](https://learn.microsoft.com/cpp/windows/latest-supported-vc-redist) for your CPU (x64 or ARM64). The `electron` package needs it to unpack its binary. Without it, `npm start` and `npx e2e run` fail with `Cannot find native binding`.

In PowerShell, if running scripts is disabled, use `npm.cmd` and `npx.cmd` instead of `npm` and `npx`.

## What's inside

- `src/main/main.js`: creates the window, connects the mock backend to IPC, and saves the theme choice.
- `src/main/mock-backend.js`: the in-memory backend. It holds the users, channels and messages, and simulates replies, typing, presence changes and new messages.
- `src/preload.cjs`: exposes the backend to the page as `window.api`.
- `src/renderer/`: the UI, written in plain HTML, CSS and JavaScript.
- `src/renderer/assets/avatars/`: profile photos for the mock users. They are stock photos from [Unsplash](https://unsplash.com/license), stored locally so the app works offline.

## Features

- Channels (public and private) and direct messages, with unread counts and mention badges
- Sending, editing (press ↑ in an empty composer) and deleting messages
- Threads, emoji reactions, and `@mention` autocomplete
- Formatting: `*bold*`, `_italic_`, `~strike~`, `` `code` ``, ```` ```blocks``` ````, and links
- Search (⌘K, or Ctrl+K on Windows and Linux), an Activity panel with your mentions, and conversation details
- Creating channels and starting new DMs
- Typing indicators and presence
- Light and dark themes. The app follows your system setting; switch it from your profile menu (bottom left)

## Environment variables

Coworkers reply to your messages, and new messages show up in other channels now and then. To keep runs predictable, for example in tests, turn this off and pin the theme with environment variables:

| Variable                 | Effect                                                     |
| ------------------------ | ---------------------------------------------------------- |
| `SLACK_MOCK_AUTOREPLY=0` | Coworkers don't reply to your messages                      |
| `SLACK_MOCK_AMBIENT=0`   | No new messages or presence changes over time               |
| `SLACK_MOCK_LATENCY=0`   | No simulated network delay (default: 120 ms)                |
| `SLACK_THEME=light`      | Start in `light`, `dark` or `system` theme, ignoring the saved choice |

The app starts with the same seed data each time.

## License

The code is under the [MIT License](LICENSE). The avatar photos are not covered by it: they are under the [Unsplash License](https://unsplash.com/license).
