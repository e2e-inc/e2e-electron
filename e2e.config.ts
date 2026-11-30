import type { E2EConfig } from 'e2e';
import { gateway } from 'ai';

export default {
  // The Vercel AI Gateway serves the model id and reads AI_GATEWAY_API_KEY, or the OIDC token of a linked Vercel project.
  agents: {
    default: {
      model: gateway('openai/gpt-6-luna-fast'),
      system: 'You are a thorough QA agent. Verify every outcome.',
    },
  },
  // Add an engine here when your tests need to drive an app.
  targets: [{ name: 'default', platform: 'custom' }],
} satisfies E2EConfig;
