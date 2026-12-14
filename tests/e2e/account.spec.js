import { expect, test } from '@playwright/test';
import { home } from './support.js';

const cloudMock = String.raw`
  let notify;
  export function watchSession(callback) {
    notify = callback;
    notify(null);
  }
  export async function authenticate(email, password, action) {
    window.cloudCalls.push([action, email]);
    if (password.length < 6) throw { code: 'auth/weak-password' };
    notify({ email });
  }
  export async function saveTelemetry(email) {
    window.cloudCalls.push(['telemetry', email]);
  }
  export async function endSession() {
    notify(null);
  }
`;

test('Firebase is only loaded on demand; signup, telemetry and signout use the existing UI flow', async ({ page }) => {
  const requests = [];
  page.on('request', req => requests.push(req.url()));
  await page.addInitScript(() => { window.cloudCalls = []; });
  await page.route('**/assets/cloud.js', route => route.fulfill({ body: cloudMock, contentType: 'text/javascript' }));
  await page.goto(home);
  await page.getByRole('button', { name: 'Abrir simulador' }).click();
  await page.getByRole('button', { name: 'Fechar' }).click();
  expect(requests.some(url => url.endsWith('/cloud.js'))).toBe(false);

  await page.getByRole('button', { name: 'Registro em nuvem' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('E-mail de teste', { exact: true }).fill('sample@example.test');
  await dialog.getByLabel('Senha de teste').fill('example-only');
  await dialog.getByRole('button', { name: 'Criar conta' }).click();
  await expect(dialog.getByText('Sessão de teste: sample@example.test')).toBeVisible();
  await dialog.getByLabel('E-mail de teste para o registro de telemetria').fill('record@example.test');
  await dialog.getByRole('button', { name: 'Gravar registro' }).click();
  await expect(dialog.getByRole('status')).toHaveText('Registro de teste gravado.');
  await dialog.getByRole('button', { name: 'Encerrar sessão' }).click();
  await expect(dialog.getByLabel('Senha de teste')).toBeVisible();
  expect(await page.evaluate(() => window.cloudCalls)).toEqual([
    ['register', 'sample@example.test'], ['telemetry', 'record@example.test'],
  ]);
  expect(requests.filter(url => url.endsWith('/cloud.js'))).toHaveLength(1);
  expect(requests.some(url => url.includes('gstatic.com'))).toBe(false);
});

test('a blocked SDK reports unavailable service and leaves controls usable', async ({ page }) => {
  await page.route('**/assets/cloud.js', route => route.abort());
  await page.goto(home);
  await page.getByRole('button', { name: 'Registro em nuvem' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('E-mail de teste', { exact: true }).fill('sample@example.test');
  await dialog.getByLabel('Senha de teste').fill('example-only');
  await dialog.getByRole('button', { name: 'Entrar' }).click();
  await expect(dialog.getByRole('status')).toHaveText('Não foi possível concluir a operação no Firebase.');
  await expect(dialog.getByRole('button', { name: 'Entrar' })).toBeEnabled();
});
