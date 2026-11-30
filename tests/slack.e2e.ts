import { describe, test } from '@e2e-dev/electron';
import { expect } from 'e2e';

describe('slack clone', () => {
  test('opens on #general', async ({ app, screen }) => {
    await app.open();

    await expect(screen.getByTestId('channel-title')).toHaveText('#general');
    await expect(screen.getByText('Welcome to the new workspace, everyone! 🎉')).toBeVisible();
  });

  test('shows the unread mention count in the window title', async ({ app, screen, electron }) => {
    await app.open();
    await expect(screen.getByTestId('channel-title')).toHaveText('#general');

    await expect(electron).toHaveTitle('(3) e2e hq');
  });

  test('sends a message to the open channel', async ({ app, screen }) => {
    await app.open();
    await expect(screen.getByTestId('channel-title')).toHaveText('#general');

    await screen.getByRole('textbox', 'Message #general').fill('Hello from e2e!');
    await screen.getByRole('button', 'Send message').tap();

    await expect(screen.getByRole('article', 'Message from Kacper').last()).toContainText('Hello from e2e!');
  });

  test('switches to another channel from the sidebar', async ({ app, screen }) => {
    await app.open();
    await expect(screen.getByTestId('channel-title')).toHaveText('#general');

    await screen.getByTestId('sidebar-engineering').tap();

    await expect(screen.getByTestId('channel-title')).toHaveText('#engineering');
    await expect(screen.getByRole('textbox', 'Message #engineering')).toBeVisible();
  });

  test('creates a channel', async ({ app, screen }) => {
    await app.open();
    await screen.getByRole('button', 'Create a channel').tap();

    await screen.getByPlaceholder('e.g. plan-budget').fill('release-notes');
    await screen.getByRole('button', 'Create').tap();

    await expect(screen.getByTestId('channel-title')).toHaveText('#release-notes');
    await expect(screen.getByTestId('sidebar-release-notes')).toBeVisible();
  });

  test('switches to the light theme from the profile menu', async ({ app, screen }) => {
    await app.open();
    await screen.getByRole('button', 'Your profile and status: Active').tap();
    await expect(screen.getByRole('radio', 'System')).toBeChecked();

    await screen.getByRole('radio', 'Light').tap();

    await expect(screen.getByRole('radio', 'Light')).toBeChecked();
    await expect(screen.getByRole('radio', 'System')).not.toBeChecked();
  });
});
