import { describe, test } from '@e2e-dev/electron';
import { expect } from 'e2e';
import { skip } from './support/agent.ts';

describe('messages', { skip }, () => {
  test('sends a message to another channel', async ({ app, agent, screen }) => {
    await app.open();

    await agent.act('send {text} in the #random channel', { params: { text: 'Tacos on Friday 🌮' } });

    await expect(screen.getByTestId('channel-title')).toHaveText('#random');
    await expect(screen.getByRole('article', 'Message from Kacper').last()).toContainText('Tacos on Friday 🌮');
  });

  test('edits your own message', async ({ app, agent, screen }) => {
    await app.open();
    await screen.getByRole('textbox', 'Message #general').fill('Standup moves to 10:00');
    await screen.getByRole('button', 'Send message').tap();
    await screen.getByRole('article', 'Message from Kacper').filter({ hasText: 'Standup moves to 10:00' }).waitFor();

    await agent.act('edit your message {old} so it says {new}', {
      params: { old: 'Standup moves to 10:00', new: 'Standup moves to 11:00' },
    });

    const message = screen.getByRole('article', 'Message from Kacper').last();
    await expect(message).toContainText('Standup moves to 11:00');
    await expect(message).toContainText('(edited)');
  });

  test('deletes your own message', async ({ app, agent, screen }) => {
    await app.open();
    await screen.getByRole('textbox', 'Message #general').fill('Wrong channel, sorry');
    await screen.getByRole('button', 'Send message').tap();
    await screen.getByRole('article', 'Message from Kacper').filter({ hasText: 'Wrong channel, sorry' }).waitFor();

    await agent.act('delete your message {text}', { params: { text: 'Wrong channel, sorry' } });

    await expect(screen.getByRole('article', 'Message from Kacper').filter({ hasText: 'Wrong channel, sorry' })).toHaveCount(0);
    await expect(screen.getByRole('article', 'Message from Margaret Hamilton').first()).toBeVisible();
  });
});
