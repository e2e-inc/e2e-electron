import { describe, test } from '@e2e-dev/electron';
import { expect } from 'e2e';
import { skip } from './support/agent.ts';

describe('channels', { skip }, () => {
  test('creates a private channel with a topic', async ({ app, agent, screen }) => {
    await app.open();

    await agent.act('create a private channel named {name} with the topic {topic}', {
      params: { name: 'launch-party', topic: 'Snacks and music for Friday' },
    });

    const title = screen.getByTestId('channel-title');
    await expect(title).toHaveText('launch-party');
    await expect(title.getByRole('image', 'Private')).toBeVisible();
    await expect(screen.getByText('Snacks and music for Friday').first()).toBeVisible();
    await expect(screen.getByTestId('sidebar-launch-party')).toBeVisible();
  });

  test('refuses a channel name that is already taken', async ({ app, agent, screen }) => {
    await app.open();

    await agent.act('submit the Create a channel form with the name {name}', { params: { name: 'general' } });

    await expect(screen.getByRole('alert')).toHaveText('A channel named #general already exists');
    await expect(screen.getByRole('dialog')).toBeVisible();
  });
});
