import { describe, test } from '@e2e-dev/electron';
import { expect } from 'e2e';
import { skip } from './support/agent.ts';

describe('direct messages', { skip }, () => {
  test('sends Ada a direct message', async ({ app, agent, screen }) => {
    await app.open();

    await agent.act('send Ada Lovelace a direct message that says {text}', { params: { text: 'Lunch at noon?' } });

    await expect(screen.getByTestId('channel-title')).toContainText('Ada Lovelace');
    await expect(screen.getByRole('article', 'Message from Kacper').last()).toContainText('Lunch at noon?');
  });

  test('starts a conversation with a coworker who has no direct messages yet', async ({ app, agent, screen }) => {
    await app.open();

    await agent.act('start a direct message with Alan Torres');

    await expect(screen.getByTestId('channel-title')).toContainText('Alan Torres');
    await expect(screen.getByTestId('sidebar-alan')).toBeVisible();
    await expect(screen.getByRole('textbox', 'Message Alan Torres')).toBeVisible();
  });
});
