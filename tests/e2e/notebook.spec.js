import { expect, test } from '@playwright/test';
import { axe, doubleType, fits, home, offlineReady } from './support.js';

async function add(page, topic) {
  await page.getByLabel('Escolher tópico').selectOption(topic);
  await page.getByRole('button', { name: 'Adicionar tópico' }).click();
}

function entry(page, title) {
  return page.locator('.reading-list > li').filter({ has: page.getByRole('link', { name: title, exact: true }) });
}

test('adds, orders and marks chapter links while keeping notes local and literal', async ({ page }) => {
  await page.goto(home);
  await page.getByRole('link', { name: 'Montar caderno de leitura' }).click();
  await expect(page.getByText('Seu caderno está vazio.')).toBeVisible();
  await add(page, 'ap1');
  await expect(entry(page, 'Geração AP1').getByRole('link')).toBeFocused();
  await add(page, 'ap2');
  const ap1 = entry(page, 'Geração AP1');
  const ap2 = entry(page, 'Geração AP2');
  await expect(ap1.getByRole('button', { name: 'Mover para cima' })).toBeDisabled();
  await expect(ap2.getByRole('button', { name: 'Mover para baixo' })).toBeDisabled();
  await ap2.getByRole('button', { name: 'Mover para cima' }).click();
  await expect(page.locator('.reading-list > li').first()).toContainText('Geração AP2');
  const note = '<i>Rever</i>\ncomparação de motores';
  await ap2.getByRole('textbox').fill(note);
  await ap2.getByRole('checkbox').check();
  await expect(page.getByText('1 de 2 tópicos lidos.')).toBeVisible();
  await page.reload();
  await expect(ap2.getByRole('textbox')).toHaveValue(note);
  await expect(ap2.getByRole('checkbox')).toBeChecked();
  await ap2.getByRole('link').click();
  await expect(page).toHaveURL(/especificacoes\.html#ap2$/);
});

test('printing includes filtered-out notes without clearing the screen filter', async ({ page }) => {
  await page.goto('caderno.html');
  await add(page, 'chassi');
  await add(page, 'torsen');
  await entry(page, 'Chassi em X-Bone').getByRole('textbox').fill('Nota privada de teste');
  await entry(page, 'Chassi em X-Bone').getByRole('checkbox').check();
  const filter = page.getByLabel('Ver no caderno');
  await filter.selectOption('pendentes');
  await expect(entry(page, 'Chassi em X-Bone')).toHaveCount(0);
  await page.emulateMedia({ media: 'print' });
  const print = page.getByRole('region', { name: 'Seleção e anotações' });
  await expect(print).toContainText('Nota privada de teste');
  await expect(print).toContainText('Diferencial Torsen');
  await expect(print).toContainText('Pendente');
  await page.emulateMedia({ media: 'screen' });
  await expect(filter).toHaveValue('pendentes');
  await expect(print).toBeHidden();
});

test('two tabs receive changes and removed topics leave no stale editors', async ({ page, context }) => {
  await page.goto('caderno.html');
  await add(page, 'fev');
  const other = await context.newPage();
  await other.goto('caderno.html');
  const second = entry(other, 'Manifesto F.E.V.');
  await second.getByRole('textbox').focus();
  const first = entry(page, 'Manifesto F.E.V.');
  await first.getByRole('textbox').fill('Conceito, não medições');
  await expect(second.getByRole('textbox')).toHaveValue('Conceito, não medições');
  await expect(second.getByRole('textbox')).toBeFocused();
  await first.getByRole('button', { name: 'Remover tópico' }).click();
  await expect(second).toHaveCount(0);
  await expect(other.getByLabel('Escolher tópico')).toBeFocused();
});

test('blocked storage keeps a working session but does not claim data survives a reload', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(window, 'localStorage', {
    get() { throw new DOMException('blocked', 'SecurityError'); },
  }));
  await page.goto('caderno.html');
  await expect(page.getByRole('status')).toContainText('Armazenamento indisponível');
  await add(page, 'origem');
  await expect(page.getByRole('status')).toContainText('Alterações apenas nesta página');
  await expect(entry(page, 'Origem do S2000')).toBeVisible();
  await page.reload();
  await expect(page.getByText('Seu caderno está vazio.')).toBeVisible();
});

test('offline notebook retains readable keyboard controls at 360px and double text', async ({ page, context }) => {
  await page.setViewportSize({ width: 360, height: 850 });
  await page.goto(home);
  await offlineReady(page);
  await context.setOffline(true);
  await page.getByRole('link', { name: 'Montar caderno de leitura' }).click();
  await add(page, 'terminal');
  await expect(entry(page, 'Telemetria simulada').getByRole('link')).toBeFocused();
  await axe(page);
  await doubleType(page);
  await fits(page);
  await entry(page, 'Telemetria simulada').getByRole('link').press('Enter');
  await expect(page.getByRole('heading', { name: 'Laboratório de telemetria.' })).toBeVisible();
});
