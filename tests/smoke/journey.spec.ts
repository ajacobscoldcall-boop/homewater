import { expect, test, type Page } from '@playwright/test';

/**
 * An ancestor's journey from the family tree (design audit item E): on the Lineages page a tree node
 * is a button named "Show <name>'s journey"; a click opens that fish's life map below the tree, Close
 * (or Esc) shuts it and gives focus back to the node, and Enter opens it from the keyboard.
 */

const SHOTS = 'tests/smoke/screenshots';

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error' && !/fonts\.(googleapis|gstatic)/.test(m.text())) errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

/** Play the current life to the spawn through the debug handle and choose an offspring. */
async function playLife(page: Page): Promise<void> {
  for (let i = 0; i < 6; i++) {
    await page.click('#btn-play');
    await page.evaluate(() => window.__hw?.completeStage());
  }
  await expect(page.locator('#recap')).toBeVisible({ timeout: 15_000 });
  await page.click('#recap-tab-next');
  await expect(page.locator('[data-offspring="0"]')).toBeVisible();
  await page.click('[data-offspring="0"]');
  await page.click('#btn-accept-name');
  await expect(page.locator('#btn-play')).toBeVisible();
}

test("an ancestor's journey opens from the family tree on the Lineages page", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('./');
  await page.click('#btn-new');
  await page.click('#btn-setup-next');
  await page.click('#btn-accept-name');
  await playLife(page);
  await playLife(page);
  await page.evaluate(async () => {
    await window.__hw?.app.save();
  });
  await page.reload();
  await page.click('#btn-lineages');
  await page.click('[data-lineage="0"]');

  const tree = page.locator('#family-tree');
  await expect(tree.locator('li.gen')).toHaveCount(3);
  // Two recorded ancestors are buttons; the fish living now is not.
  await expect(tree.locator('button[data-journey]')).toHaveCount(2);
  const first = tree.locator('button[data-journey="1"]');
  const name = (await first.locator('.who b').textContent())!.trim();
  await expect(page.getByRole('button', { name: `Show ${name}${name.endsWith('s') ? "'" : "'s"} journey` })).toHaveCount(1);
  await expect(first).toHaveAttribute('aria-expanded', 'false');

  // A click opens the map below the tree.
  await first.click();
  const panel = page.locator('.ancestor-journey');
  await expect(panel).toBeVisible();
  await expect(first).toHaveAttribute('aria-expanded', 'true');
  await expect(panel.locator('h3')).toContainText(name);
  await expect(panel.locator('figure.life-map')).toHaveAttribute('data-state', 'spawned');
  await expect(panel.locator('.lm-route.done')).toHaveCount(1);
  await panel.scrollIntoViewIfNeeded();
  await page.setViewportSize({ width: 1280, height: 1600 });
  await page.locator('.ftree-wrap').screenshot({ path: `${SHOTS}/ancestor-journey.png` });
  await page.setViewportSize({ width: 1280, height: 720 });

  // Another node replaces it; Close shuts it and gives focus back to that node.
  const second = tree.locator('button[data-journey="2"]');
  await second.click();
  await expect(first).toHaveAttribute('aria-expanded', 'false');
  await expect(second).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('.ancestor-journey figure.life-map')).toHaveCount(1);
  await panel.locator('.aj-close').click();
  await expect(panel).toBeHidden();
  await expect(second).toBeFocused();

  // Keyboard: Enter opens it, Esc closes it first (the page stays), a second Esc goes back to the list.
  await first.focus();
  await page.keyboard.press('Enter');
  await expect(panel).toBeVisible();
  // Focus moves into the panel (keyboard-and-voice playtest: it stayed on the node, scrolled off screen).
  await expect(panel.locator('.aj-close')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  await expect(first).toBeFocused();
  await expect(page.locator('#family-tree')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#lineages [data-lineage]')).toHaveCount(1);

  expect(errors).toEqual([]);
});
