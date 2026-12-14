import { expect, test } from '@playwright/test';
import { axe, fits, home } from './support.js';

test('reading settings are usable with blocked storage and do not claim persistence', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.addInitScript(() => Object.defineProperty(window, 'localStorage', {
    get() { throw new DOMException('blocked', 'SecurityError'); },
  }));
  await page.goto('acessibilidade.html');
  await page.getByLabel('Tamanho do texto').selectOption('large');
  await page.getByLabel('Aumentar contraste').check();
  await expect(page.getByRole('status')).toContainText('Armazenamento indisponível');
  await expect(page.locator('html')).toHaveAttribute('data-contrast', 'more');
  await fits(page);
  await axe(page);
  await page.reload();
  await expect(page.locator('html')).not.toHaveAttribute('data-size', 'large');
  await expect(page.getByLabel('Tamanho do texto')).toHaveValue('normal');
});

test('reduced motion and enlarged type preserve the hero reading order and keyboard skip link', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('acessibilidade.html');
  await page.getByLabel('Tamanho do texto').selectOption('large');
  await page.getByRole('link', { name: 'Voltar ao dossiê' }).click();
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: 'Pular para o conteúdo' });
  await expect(skip).toBeFocused();
  await skip.press('Enter');
  await expect(page.getByRole('main')).toBeFocused();
  await expect(page.getByRole('heading', { name: 'Honda S2000.' })).toBeVisible();
  await expect(page.getByRole('img', { name: /Ilustração em perfil/ })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Modelo 3D' })).toHaveCount(0);
  await fits(page);
});
