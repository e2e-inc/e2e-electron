import { describe, test } from '@e2e-dev/electron';
import { expect } from 'e2e';

// Agent steps call the model in e2e.config.ts. Without a key these tests are skipped.
const skip = process.env.AI_GATEWAY_API_KEY ? false : 'set AI_GATEWAY_API_KEY to run agent tests';

describe('slack clone with an agent', () => {
  test('the agent sends Ada a direct message', { skip }, async ({ app, agent, screen }) => {
    await app.open();

    await agent.act('send Ada Lovelace a direct message that says {text}', { params: { text: 'Lunch at noon?' } });

    await expect(screen.getByTestId('channel-title')).toContainText('Ada Lovelace');
    await expect(screen.getByRole('article', 'Message from Kacper').last()).toContainText('Lunch at noon?');
  });
});
