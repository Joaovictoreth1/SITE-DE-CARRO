import { expect, test } from '@playwright/test';
import { axe, doubleType, fits, home, offlineReady } from './support.js';

async function start(page, theme) {
  await page.getByLabel('Tema da revisão').selectOption(theme);
  await page.getByRole('button', { name: 'Começar revisão' }).click();
}

async function grade(page, choice) {
  await page.getByRole('radio', { name: choice, exact: true }).check();
  await page.getByRole('button', { name: 'Conferir resposta' }).click();
}

test('guided reading grades responses, links to the source and retries only missed questions', async ({ page }) => {
  await page.goto(home);
  await page.getByRole('link', { name: 'Revisar o arquivo' }).click();
  await start(page, 'Gerações');
  const first = page.getByRole('heading', { name: 'Qual motor está registrado para o AP1?' });
  await expect(first).toBeFocused();
  await page.getByRole('button', { name: 'Conferir resposta' }).click();
  await expect(first).toBeVisible();
  await expect(page.getByRole('status')).toBeEmpty();
  await grade(page, '2,0 L F20C');
  await expect(page.getByRole('status')).toHaveText('Resposta correta.');
  await expect(page.getByRole('link', { name: 'Consultar fonte no dossiê' })).toHaveAttribute('href', 'especificacoes.html#ap1');
  await expect(page.getByRole('button', { name: 'Próxima questão' })).toBeFocused();
  await expect(page.getByRole('radio', { name: '2,0 L F20C' })).toBeDisabled();
  await page.getByRole('button', { name: 'Próxima questão' }).press('Enter');
  await grade(page, 'AP2');
  await expect(page.getByRole('status')).toHaveText('Resposta diferente da registrada.');
  await page.getByRole('button', { name: 'Próxima questão' }).click();
  await grade(page, 'AP2');
  await page.getByRole('button', { name: 'Ver revisão' }).click();
  await expect(page.getByText('Acertos: 2 de 3.')).toBeFocused();
  await expect(page.getByText('Sua resposta: AP2. Resposta do arquivo: AP1.')).toBeVisible();
  await page.getByRole('button', { name: 'Rever questões incorretas' }).click();
  await expect(page.getByText('Questão 1 de 1 / Gerações')).toBeVisible();
  await grade(page, 'AP1');
  await page.getByRole('button', { name: 'Ver revisão' }).click();
  await expect(page.getByText('Acertos: 1 de 1.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Rever questões incorretas' })).toHaveCount(0);
});

test('offline review works with keyboard, references and large text without storing answers', async ({ page, context }) => {
  await page.setViewportSize({ width: 360, height: 850 });
  await page.goto(home);
  await offlineReady(page);
  await context.setOffline(true);
  await page.getByRole('link', { name: 'Revisar o arquivo' }).click();
  await start(page, 'Conceito');
  await page.getByRole('radio').first().focus();
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('radio', { name: 'Uma meta de potência de pico' })).toBeChecked();
  await page.getByRole('button', { name: 'Conferir resposta' }).press('Enter');
  await expect(page.getByRole('status')).toHaveText('Resposta correta.');
  await axe(page);
  await doubleType(page);
  await fits(page);
  const reference = page.getByRole('link', { name: 'Consultar fonte no dossiê' });
  await reference.press('Enter');
  await expect(page).toHaveURL(/especificacoes\.html#fev$/);
  await expect(page.getByText('850 kW', { exact: true })).toBeVisible();
  await page.goto('revisao.html');
  await expect(page.getByRole('button', { name: 'Começar revisão' })).toBeVisible();
  await expect(page.getByText('Resposta correta.')).toHaveCount(0);
});

test('changing theme discards the current round and returns focus to the topic selector', async ({ page }) => {
  await page.goto('revisao.html');
  await start(page, 'História');
  await grade(page, '50º aniversário da Honda');
  await page.getByRole('button', { name: 'Trocar tema' }).click();
  await expect(page.getByLabel('Tema da revisão')).toBeFocused();
  await start(page, 'Simulação');
  await expect(page.getByRole('heading', { name: 'De onde vêm as leituras do laboratório?' })).toBeFocused();
  await expect(page.getByRole('status')).toBeEmpty();
  await expect(page.getByRole('radio').first()).not.toBeChecked();
});
