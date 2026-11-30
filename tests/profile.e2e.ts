import { describe, test } from '@e2e-dev/electron';
import { expect } from 'e2e';
import { skip } from './support/agent.ts';

describe('profile', { skip }, () => {
  test('sets your status to away', async ({ app, agent, screen }) => {
    await app.open();

    await agent.act('set yourself as away');

    await expect(screen.getByRole('button', 'Your profile and status: Away')).toBeVisible();
  });

  test('switches to the dark theme', async ({ app, agent, screen, electron }) => {
    await app.open();

    await agent.act('switch the theme to Dark');

    await expect(screen.getByRole('radio', 'Dark')).toBeChecked();
    expect(await electron.evaluate(({ nativeTheme }) => nativeTheme.themeSource)).toBe('dark');
  });
});
