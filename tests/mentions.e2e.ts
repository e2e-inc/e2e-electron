import { describe, test } from '@e2e-dev/electron';
import { expect } from 'e2e';
import { skip } from './support/agent.ts';

describe('mentions', { skip }, () => {
  test('mentions a coworker in a message', async ({ app, agent, screen }) => {
    await app.open();

    await agent.act('in #design, send a message that mentions Grace Kim and says {text}', {
      params: { text: 'can you review the new icons?' },
    });

    const message = screen.getByRole('article', 'Message from Kacper').last();
    await expect(screen.getByTestId('channel-title')).toHaveText('#design');
    await expect(message.getByText('@grace')).toBeVisible();
    await expect(message).toContainText('can you review the new icons?');
  });

  test('lists messages that mention you in Activity', async ({ app, agent, screen }) => {
    await app.open();

    await agent.act('open Activity');

    const panel = screen.getByRole('complementary', 'Side panel');
    await expect(panel).toContainText('Mentions of @kacper');
    await expect(panel).toContainText('can you share the final cut');
  });
});
