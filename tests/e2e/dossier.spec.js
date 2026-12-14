import { expect, test } from '@playwright/test';
import { doubleType, fits, home } from './support.js';

test('desktop chapter lead remains pinned while the engineering panels scroll', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(home);
  const lead = page.locator('.engineering-lead');
  const card = page.locator('.engineering-chapters .chapter').nth(1);
  await page.locator('#engineering').evaluate(node => {
    window.scrollTo(0, window.scrollY + node.getBoundingClientRect().top + 100);
  });
  const firstLead = await lead.boundingBox();
  const firstCard = await card.boundingBox();
  await page.evaluate(() => window.scrollBy(0, 200));
  const secondLead = await lead.boundingBox();
  const secondCard = await card.boundingBox();
  expect(Math.abs(firstLead.y - secondLead.y)).toBeLessThan(2);
  expect(firstCard.y - secondCard.y).toBeGreaterThan(180);
  const stickyEnded = await page.locator('#fev').evaluate(async node => {
    node.scrollIntoView();
    await new Promise(requestAnimationFrame);
    return document.querySelector('.engineering-lead').getBoundingClientRect().bottom < innerHeight / 2;
  });
  expect(stickyEnded).toBe(true);
});

test('mobile section indicator follows direct anchors and leaves no pinned obstruction', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(home + '#engineering');
  const menu = page.locator('.mobile-menu');
  const toggle = menu.locator('summary');
  await expect(toggle).toBeInViewport();
  const box = await toggle.boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  const current = menu.getByRole('link', { name: 'Engenharia' });
  await expect(current).toHaveAttribute('aria-current', 'location');
  await expect(page.locator('.engineering-lead')).toHaveCSS('position', 'static');
  await menu.getByRole('link', { name: 'Manifesto F.E.V.' }).click();
  await expect(page.locator('#fev')).toBeFocused();
  await expect(menu).not.toHaveAttribute('open', '');
  await toggle.evaluate(node => node.focus({ preventScroll: true }));
  await page.keyboard.press('Enter');
  await expect(menu.getByRole('link', { name: 'Manifesto F.E.V.' })).toHaveAttribute('aria-current', 'location');
  await doubleType(page);
  await fits(page);
});

test('simulator starts only by request, pauses on close and leaves Firebase unloaded', async ({ page }) => {
  await page.clock.install();
  await page.addInitScript(() => {
    let draw = 0;
    Math.random = () => (.1 + (draw++ % 6) / 10);
  });
  const requests = [];
  page.on('request', request => requests.push(request.url()));
  await page.goto(home);
  await page.getByRole('button', { name: 'Abrir simulador' }).click();
  const rpm = page.locator('#rpm');
  await expect(rpm).toHaveText('1.200');
  await page.clock.runFor(1800);
  await expect(rpm).toHaveText('1.200');
  await page.getByRole('button', { name: 'Iniciar atualização' }).click();
  const running = await rpm.textContent();
  await page.clock.runFor(900);
  await expect(rpm).not.toHaveText(running);
  await page.keyboard.press('Escape');
  const paused = await rpm.textContent();
  await page.clock.runFor(1800);
  await page.getByRole('button', { name: 'Abrir simulador' }).click();
  await expect(rpm).toHaveText(paused);
  await expect(page.getByRole('button', { name: 'Iniciar atualização' })).toBeVisible();
  expect(requests.some(url => /cloud\.js|gstatic/.test(url))).toBe(false);
});

test('account focus and restored session are independent of the simulator and survive reopening', async ({ page }) => {
  const requested = [];
  await page.route('**/assets/cloud.js', route => {
    requested.push(route.request().url());
    return route.fulfill({
      contentType: 'text/javascript',
      body: 'export const watchSession = callback => callback({ email: "restored@example.test", isAnonymous: false });',
    });
  });
  await page.goto(home);
  expect(requested).toHaveLength(0);
  const launcher = page.getByRole('button', { name: 'Registro em nuvem' });
  await launcher.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText('Sessão de teste: restored@example.test')).toBeVisible();
  await expect(dialog.getByLabel('Senha de teste')).toBeHidden();
  await dialog.getByRole('button', { name: 'Fechar' }).click();
  await expect(launcher).toBeFocused();
  await launcher.press('Enter');
  await expect(dialog.getByRole('button', { name: 'Gravar registro' })).toBeVisible();
  expect(requested).toHaveLength(1);
});
