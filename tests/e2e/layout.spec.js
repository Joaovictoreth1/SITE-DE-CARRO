import { expect, test } from '@playwright/test';
import { axe, doubleType, fits, home, pages, widths } from './support.js';

for (const width of widths) {
  test('dossier at ' + width + 'px fits at standard and double computed text size', async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    expect((await page.goto(home)).ok()).toBe(true);
    await fits(page);
    await doubleType(page);
    await fits(page);
  });
}

for (const path of pages) {
  test(path + ' passes axe and fits narrow enlarged text', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    expect((await page.goto(path)).ok()).toBe(true);
    await axe(page);
    await doubleType(page);
    await fits(page);
  });
}

test('the hero keeps Honda and S2000 whole and visible at 360px with doubled text', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(home);
  await doubleType(page);
  const words = await page.locator('#hero-title .title-line').evaluateAll(lines => lines.map(line => {
    const range = document.createRange();
    range.selectNodeContents(line.firstElementChild);
    const bounds = line.getBoundingClientRect();
    const fragments = Array.from(range.getClientRects());
    return [line.textContent, fragments.length, fragments.every(rect => rect.right <= bounds.right + 1)];
  }));
  expect(words).toEqual([['Honda', 1, true], ['S2000.', 1, true]]);
  await fits(page);
});

test('account and simulator dialogs are accessible, focus-contained and fit enlarged text', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.route('**/assets/cloud.js', route => route.fulfill({
    contentType: 'text/javascript',
    body: 'export const watchSession = callback => callback(null);',
  }));
  await page.goto(home);
  for (const label of ['Abrir simulador', 'Registro em nuvem']) {
    const launcher = page.getByRole('button', { name: label });
    await launcher.click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await axe(page);
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(launcher).toBeFocused();
  }
  await doubleType(page);
  await page.getByRole('button', { name: 'Abrir simulador' }).click();
  const dimensions = await page.getByRole('dialog').evaluate(node => [node.clientWidth, node.scrollWidth]);
  expect(dimensions[1]).toBeLessThanOrEqual(dimensions[0] + 1);
});

test('all public routes load without console errors or external requests', async ({ page, baseURL }) => {
  const origin = new URL(baseURL).origin;
  const external = [];
  const errors = [];
  page.on('request', request => {
    if (new URL(request.url()).origin !== origin) external.push(request.url());
  });
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text());
  });
  for (const path of pages) {
    const response = await page.goto(path);
    expect(response.ok(), path).toBeTruthy();
    await expect(page.getByRole('main')).toBeVisible();
  }
  expect(errors).toEqual([]);
  expect(external).toEqual([]);
});
