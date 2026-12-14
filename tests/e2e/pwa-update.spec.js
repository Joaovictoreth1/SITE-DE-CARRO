import { expect, test } from '@playwright/test';
import { key, owner } from '../../assets/offline-cache.js';
import { home, offlineReady } from './support.js';

test('worker updates wait for confirmation, reload and retain unrelated caches', async ({ page, request, baseURL }) => {
  const original = key(baseURL);
  const next = owner(baseURL) + 'browser-test';
  await page.goto(home);
  await offlineReady(page);
  const originalController = await page.evaluate(async cache => {
    await caches.open('unrelated-dossier');
    return [navigator.serviceWorker.controller.state, (await caches.keys()).includes(cache)];
  }, original);
  expect(originalController).toEqual(['activated', true]);

  await request.get('__test_revision?value=browser-test');
  try {
    await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.ready;
      await registration.update();
    });
    const activate = page.getByRole('button', { name: 'Atualizar agora' });
    await expect(activate).toBeVisible();
    const waiting = await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.ready;
      return [registration.waiting.state, await caches.keys()];
    });
    expect(waiting[0]).toBe('installed');
    expect(waiting[1]).toEqual(expect.arrayContaining([original, next, 'unrelated-dossier']));

    await Promise.all([
      page.waitForEvent('load'),
      activate.click(),
    ]);
    await expect(page.getByRole('heading', { name: 'Honda S2000.' })).toBeVisible();
    await expect(activate).toHaveCount(0);
    const remaining = await page.evaluate(() => caches.keys());
    expect(remaining).toContain(next);
    expect(remaining).toContain('unrelated-dossier');
    expect(remaining).not.toContain(original);
  } finally {
    await request.get('__test_revision');
  }
});
