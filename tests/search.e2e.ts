import { describe, test } from '@e2e-dev/electron';
import { expect } from 'e2e';
import { skip } from './support/agent.ts';

describe('search', { skip }, () => {
  test('finds messages by keyword', async ({ app, agent, screen }) => {
    await app.open();

    await agent.act('search messages for {query}', { params: { query: 'deploy' } });

    const results = screen.getByTestId('search-results');
    await expect(results).toContainText('Staging deploy finished');
    await expect(results.getByRole('button')).toHaveCount(1);
  });

  test('opens a search result in its channel', async ({ app, agent, screen }) => {
    await app.open();
    await screen.getByRole('searchbox', 'Search messages').fill('deploy');
    await screen.getByRole('searchbox', 'Search messages').press('Enter');
    await screen.getByTestId('search-results').getByText('Staging deploy finished', { exact: false }).waitFor();

    await agent.act('open the search result from Linus Park');

    await expect(screen.getByTestId('channel-title')).toHaveText('#engineering');
    await expect(screen.getByRole('article', 'Message from Linus Park').filter({ hasText: 'Staging deploy finished' })).toBeVisible();
  });
});
