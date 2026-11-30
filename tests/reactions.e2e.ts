import { describe, test } from '@e2e-dev/electron';
import { expect } from 'e2e';
import { skip } from './support/agent.ts';

describe('reactions', { skip }, () => {
  test('reacts to a message with an emoji from the picker', async ({ app, agent, screen }) => {
    await app.open();
    await screen.getByRole('article', 'Message from Linus Park').filter({ hasText: 'Office wifi' }).waitFor();

    await agent.act("react to Linus Park's message about the office wifi with {emoji}", { params: { emoji: '🎉' } });

    const message = screen.getByRole('article', 'Message from Linus Park').filter({ hasText: 'Office wifi' });
    await expect(message.getByRole('button', '🎉 1', { pressed: true })).toBeVisible();
  });
});
