import type { E2EConfig } from 'e2e';
import { electron } from '@e2e-dev/electron';
import { gateway } from 'ai';

export default {
  // The Vercel AI Gateway serves the model id and reads AI_GATEWAY_API_KEY, or the OIDC token of a linked Vercel project.
  // Only tests that use `agent` need it; tests/slack.e2e.ts runs without one.
  agents: {
    default: {
      model: gateway('openai/gpt-6-luna-fast'),
      system: 'You are a thorough QA agent. Verify every outcome.',
      context: [
        'The app is a Slack clone for the e2e inc workspace, with channels such as #general and direct messages with coworkers.',
        'You are signed in as Kacper (@kacper).',
        'Hovering a message shows its actions: quick reactions, Add reaction, Reply in thread, and, on your own messages, Edit message and Delete message.',
        'The profile and status button at the bottom left opens a menu to set yourself as away and to pick the theme.',
      ].join(' '),
    },
  },
  targets: [
    {
      name: 'electron',
      // The runner launches the app with the `electron` package installed here,
      // on an empty user-data directory for every test, on macOS, Windows, and Linux.
      engine: electron({
        // Turn off simulated activity so every run sees the same screens.
        env: { SLACK_MOCK_AUTOREPLY: '0', SLACK_MOCK_AMBIENT: '0', SLACK_MOCK_LATENCY: '0' },
      }),
      app: { appPath: '.', launchArguments: ['--lang=en-US'] },
    },
  ],
} satisfies E2EConfig;
