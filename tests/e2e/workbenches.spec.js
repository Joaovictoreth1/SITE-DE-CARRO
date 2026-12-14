import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { axe, doubleType, fits, home, offlineReady } from './support.js';

test('laboratory compares simulated metrics, exports CSV and clears its local window', async ({ page }) => {
  await page.goto('laboratorio.html');
  const single = page.getByRole('button', { name: 'Gerar uma amostra' });
  const save = page.getByRole('button', { name: 'Baixar CSV simulado' });
  await expect(save).toBeDisabled();
  const rows = page.locator('[data-lab-samples] tr');
  await expect(rows).toHaveCount(0);
  for (let i = 0; i < 12; i += 1) await single.click();
  await expect(rows).toHaveCount(10);
  await expect(rows.first().getByRole('rowheader')).toHaveText('3');
  await page.getByLabel('Linhas na tabela').selectOption('60');
  await expect(rows).toHaveCount(12);
  await expect(rows.first().getByRole('rowheader')).toHaveText('1');
  await page.getByLabel('Grandeza no gráfico').selectOption('temperature');
  await expect(page.getByRole('img', { name: /Temperatura simulada/ })).toBeVisible();
  await expect(page.locator('[data-stat="minimum"]')).toContainText('°C');
  const pending = page.waitForEvent('download');
  await save.click();
  const file = await pending;
  expect(file.suggestedFilename()).toBe('motornews-telemetria-simulada.csv');
  const content = await readFile(await file.path(), 'utf8');
  const [columnNames, ...observations] = content.split('\r\n');
  expect(columnNames).toBe('leitura;rpm_simulado;temperatura_simulada_c');
  expect(observations).toHaveLength(12);
  for (const [i, row] of observations.entries()) {
    const [position, rpm, temperature] = row.split(';').map(Number);
    expect(position).toBe(i + 1);
    expect(rpm).toBeGreaterThanOrEqual(1000);
    expect(rpm).toBeLessThanOrEqual(9000);
    expect(temperature).toBeGreaterThanOrEqual(80);
    expect(temperature).toBeLessThanOrEqual(110);
  }
  await page.getByRole('button', { name: 'Limpar amostras' }).click();
  await expect(single).toBeFocused();
  await expect(save).toBeDisabled();
  await expect(page.getByText('Nenhuma amostra registrada.')).toBeVisible();
});

test('automatic sequence pauses and does not persist records after reload', async ({ page }) => {
  await page.clock.install();
  await page.goto('laboratorio.html');
  await page.getByRole('button', { name: 'Iniciar sequência' }).click();
  const rows = page.locator('[data-lab-samples] tr');
  await expect(rows).toHaveCount(1);
  await page.clock.runFor(1800);
  await expect(rows).toHaveCount(3);
  await page.getByRole('button', { name: 'Pausar sequência' }).click();
  await page.clock.runFor(1800);
  await expect(rows).toHaveCount(3);
  await page.reload();
  await expect(rows).toHaveCount(0);
});

test('chassis highlights deep link, support history and expose an exact address for sharing', async ({ page }) => {
  await page.goto('engenharia.html?componentes=torsen,unknown');
  const layer = name => page.getByRole('button', { name, exact: true });
  await expect(layer('Diferencial')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-drawing="torsen"]')).toHaveClass(/selected/);
  await layer('Estrutura').click();
  await expect(page.getByRole('status')).toHaveText('2 camadas destacadas.');
  await page.getByRole('button', { name: 'Selecionar endereço desta vista' }).click();
  const address = page.getByRole('textbox', { name: 'Endereço da vista atual' });
  await expect(address).toHaveValue(page.url());
  await expect(address).toBeFocused();
  await page.goBack();
  await expect(layer('Estrutura')).toHaveAttribute('aria-pressed', 'false');
  await expect(layer('Diferencial')).toHaveAttribute('aria-pressed', 'true');
  await layer('Limpar destaques').click();
  await expect(layer('Estrutura')).toBeFocused();
  await expect(page.getByRole('status')).toHaveText('Sem camadas destacadas.');
});

test('engineering and telemetry lab are available together offline', async ({ page, context }) => {
  await page.goto(home);
  await offlineReady(page);
  await context.setOffline(true);
  await page.getByRole('link', { name: 'Explorar o esquema por camadas' }).click();
  await page.getByRole('button', { name: 'Suspensão', exact: true }).click();
  await expect(page.getByRole('status')).toHaveText('1 camada destacada.');
  await page.getByRole('link', { name: 'Laboratório', exact: true }).click();
  await page.getByRole('button', { name: 'Gerar uma amostra' }).click();
  await expect(page.locator('[data-lab-samples] tr')).toHaveCount(1);
});

test('populated views work with axe and enlarge without horizontal scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 850 });
  await page.goto('engenharia.html?componentes=estrutura,torsen');
  await page.getByRole('button', { name: 'Selecionar endereço desta vista' }).click();
  await axe(page);
  await doubleType(page);
  await fits(page);

  await page.goto('laboratorio.html');
  await page.getByRole('button', { name: 'Gerar uma amostra' }).click();
  await axe(page);
  await doubleType(page);
  await fits(page);
});
