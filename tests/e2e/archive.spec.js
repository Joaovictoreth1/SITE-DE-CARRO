import { expect, test } from '@playwright/test';
import { home } from './support.js';

test('shows comparable rows without filling absent figures and prints the chosen view', async ({ page }) => {
  await page.addInitScript(() => { window.print = () => { window.didPrint = true; }; });
  await page.goto('comparativo.html');
  const table = page.getByRole('table');
  const rows = table.getByRole('row');
  await expect(rows).toHaveCount(8);
  await page.getByLabel('Grupo de especificações').selectOption('chassi');
  await expect(rows).toHaveCount(4);
  await expect(rows.filter({ hasText: 'Rodas' })).toContainText('Não consta');
  await page.getByRole('checkbox').check();
  await expect(rows).toHaveCount(3);
  await page.getByRole('button', { name: 'Imprimir comparativo' }).click();
  await expect.poll(() => page.evaluate(() => window.didPrint)).toBe(true);
  await page.emulateMedia({ media: 'print' });
  await expect(page.getByRole('button', { name: 'Imprimir comparativo' })).toBeHidden();
  await expect(rows).toHaveCount(3);
  await page.emulateMedia({ media: 'screen' });
  await page.getByRole('button', { name: 'Limpar filtros' }).click();
  await expect(rows).toHaveCount(8);
  await expect(page.getByLabel('Grupo de especificações')).toBeFocused();
});

test('matches accent-insensitive prefixes then recovers a hidden linked group', async ({ page }) => {
  await page.goto('especificacoes.html');
  const search = page.getByRole('searchbox');
  await search.fill('SUSPENSAO, traseira');
  await expect(page.getByRole('status')).toHaveText('1 especificação encontrada.');
  await expect(page.getByRole('heading', { name: 'AP1', exact: true })).toBeVisible();
  await page.getByLabel('Grupo', { exact: true }).selectOption('conceito');
  await expect(page.getByRole('status')).toHaveText('Nenhuma especificação encontrada.');
  await page.getByRole('link', { name: 'Manifesto F.E.V.', exact: true }).click();
  await expect(page).toHaveURL(/#fev$/);
  await expect(page.locator('#fev')).toBeFocused();
  await expect(page.getByText('850 kW')).toBeVisible();
  await search.fill('850');
  await expect(page.getByRole('status')).toHaveText('1 especificação encontrada.');
  await page.getByRole('button', { name: 'Limpar filtros' }).click();
  await expect(search).toBeFocused();
  await expect(page.getByText('Torsen', { exact: true })).toBeVisible();
});

test('timeline links to the recorded generations and keeps the proposal outside production history', async ({ page }) => {
  await page.goto(home);
  await page.getByRole('link', { name: 'Ver linha do tempo' }).click();
  await page.getByRole('link', { name: '2004–2009 / AP2' }).click();
  await expect(page).toHaveURL(/#ap2$/);
  await expect(page.locator('#ap2')).toContainText('17 polegadas');
  await expect(page.getByText('Fora da cronologia de produção')).toBeVisible();
  await page.getByRole('link', { name: 'Consultar ficha do AP2' }).click();
  await expect(page).toHaveURL(/especificacoes\.html#ap2$/);
  await expect(page.locator('#ap2')).toContainText('8.200 rpm');
});

test('skip link and menu support keyboard navigation and Escape', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(home);
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Pular para o conteúdo' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('main')).toBeFocused();
  const summary = page.locator('.mobile-menu summary');
  await summary.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.mobile-menu')).toHaveAttribute('open', '');
  await page.keyboard.press('Escape');
  await expect(summary).toBeFocused();
  await expect(page.locator('.mobile-menu')).not.toHaveAttribute('open', '');
  await page.keyboard.press('Enter');
  await page.getByRole('link', { name: 'Engenharia', exact: true }).focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#engineering')).toBeFocused();
  await expect(page.locator('.mobile-menu')).not.toHaveAttribute('open', '');
});
