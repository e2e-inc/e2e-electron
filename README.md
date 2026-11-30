# e2e-electron

A Slack clone built with Electron. There is no real server: the backend is mocked in the main process and the UI talks to it over IPC.

![The #engineering channel with a thread open on Ada's message about Electron support](docs/screenshot.png)

## Run it

```sh
npm install
npm start
```

## What's inside

- `src/main/main.js`: creates the window and connects the mock backend to IPC.
- `src/main/mock-backend.js`: the in-memory backend. It holds the users, channels and messages, and simulates replies, typing, presence changes and new messages.
- `src/preload.cjs`: exposes the backend to the page as `window.api`.
- `src/renderer/`: the UI, written in plain HTML, CSS and JavaScript.
- `src/renderer/assets/avatars/`: profile photos for the mock users. They are stock photos from [Unsplash](https://unsplash.com/license), stored locally so the app works offline.

## Features

- Channels (public and private) and direct messages, with unread counts and mention badges
- Sending, editing (press ↑ in an empty composer) and deleting messages
- Threads, emoji reactions, and `@mention` autocomplete
- Formatting: `*bold*`, `_italic_`, `~strike~`, `` `code` ``, ```` ```blocks``` ````, and links
- Search (⌘K), an Activity panel with your mentions, and conversation details
- Creating channels and starting new DMs
- Typing indicators and presence

## Simulated activity

Coworkers reply to your messages, and new messages show up in other channels now and then. To keep runs predictable, for example in tests, turn this off with environment variables:

| Variable                 | Effect                                       |
| ------------------------ | -------------------------------------------- |
| `SLACK_MOCK_AUTOREPLY=0` | Coworkers don't reply to your messages        |
| `SLACK_MOCK_AMBIENT=0`   | No new messages or presence changes over time |
| `SLACK_MOCK_LATENCY=0`   | No simulated network delay (default: 120 ms)  |

The app starts with the same seed data each time.

## License

The code is under the [MIT License](LICENSE). The avatar photos are not covered by it: they are under the [Unsplash License](https://unsplash.com/license).
