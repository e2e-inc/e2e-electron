import { describe, test } from '@e2e-dev/electron';
import { expect } from 'e2e';
import { skip } from './support/agent.ts';

describe('threads', { skip }, () => {
  test('replies in a thread', async ({ app, agent, screen }) => {
    await app.open();
    await screen.getByTestId('sidebar-engineering').tap();
    await screen.getByRole('article', 'Message from Ada Lovelace').filter({ hasText: 'Electron support' }).waitFor();

    await agent.act("reply in the thread on Ada Lovelace's message about Electron support with {text}", {
      params: { text: 'I can help with the docs' },
    });

    await expect(screen.getByTestId('thread')).toContainText('I can help with the docs');
    await expect(screen.getByText('3 replies').first()).toBeVisible();
  });
});
