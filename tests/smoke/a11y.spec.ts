import { expect, test, type Page } from '@playwright/test';

/**
 * Screen readers: every menu screen is the page's main landmark, named by its heading; choices sit in
 * labelled groups; Settings' tabs control a labelled tab panel; offspring cards have short names with
 * their traits as a description. See tests/smoke/aria-dump.mjs for the full snapshots.
 */
const main = (page: Page, name: string) => page.getByRole('main', { name });

test('menus have headings, landmarks and labels for screen readers', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('homewater.settings', JSON.stringify({ volume: 0, muted: true })));
  await page.goto('./');
  await expect(main(page, 'Homewater').getByRole('heading', { level: 1, name: 'Homewater' })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Main menu' })).toBeVisible();

  await page.click('#btn-settings');
  await expect(main(page, 'Settings').getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible();
  await page.click('#tab-audio');
  await expect(page.getByRole('tab', { name: 'Audio', selected: true })).toBeVisible();
  const panel = page.getByRole('tabpanel', { name: 'Audio' });
  await expect(panel.getByRole('heading', { level: 3, name: 'Read captions aloud' })).toBeVisible();
  await expect(panel.getByRole('button', { name: 'Read captions aloud', pressed: false })).toBeVisible();
  await expect(panel.getByRole('slider', { name: 'Volume', exact: true })).toBeVisible();
  await page.click('#btn-settings-back');

  await page.click('#btn-new');
  const setup = main(page, 'Start a lineage');
  for (const g of ['Gore', 'How to start', 'Sex', 'Home spawning ground', 'River', 'Difficulty']) await expect(setup.getByRole('group', { name: g })).toBeVisible();
  await expect(setup.getByRole('group', { name: 'Difficulty' }).getByRole('button', { name: /Field guide/, pressed: true })).toBeVisible();
  await page.click('#btn-setup-next');
  await page.click('#btn-accept-name');
  await expect(main(page, 'Egg and alevin').getByRole('button', { name: 'Begin' })).toBeVisible();
  await page.click('#btn-play');
  await page.evaluate(() => window.__hw?.step(10));
  await page.keyboard.press('Escape');
  await expect(main(page, 'Paused').getByRole('navigation', { name: 'Pause menu' })).toBeVisible();
  await page.click('#btn-resume');
  await expect(page.getByRole('main')).toHaveCount(0); // no menu landmark over play
  await expect(page.getByRole('region', { name: 'Your fish' })).toBeVisible();

  await page.evaluate(() => window.__hw?.completeStage());
  for (let i = 1; i < 6; i++) {
    await page.locator('#btn-play').waitFor();
    await page.evaluate(() => document.getElementById('btn-play')?.click());
    await page.evaluate(() => window.__hw?.completeStage());
  }
  await page.locator('#recap').waitFor({ timeout: 30_000 });
  await expect(page.getByRole('tablist', { name: 'Pages' })).toBeVisible();
  await page.evaluate(() => document.getElementById('recap-tab-next')?.click());
  const cards = page.getByRole('tabpanel', { name: 'Next generation' }).getByRole('button', { name: /^Choose \w+, (female|male)/ });
  await expect(cards.first()).toBeVisible();
  expect(await cards.count()).toBeGreaterThanOrEqual(2);
  const desc = await cards.first().getAttribute('aria-describedby');
  expect(((await page.locator(`#${desc}`).textContent()) ?? '').length).toBeGreaterThan(20);
});
