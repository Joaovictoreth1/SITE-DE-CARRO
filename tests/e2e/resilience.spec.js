import { expect, test } from '@playwright/test';
import { home, offlineReady } from './support.js';

for (const touch of [false, true]) {
  test(`the laboratory link keeps its hit target during reveal with ${touch ? 'touch' : 'mouse'}`, async ({ browser, baseURL }) => {
    const context = await browser.newContext({
      baseURL,
      viewport: { width: touch ? 390 : 1440, height: 900 },
      hasTouch: touch,
      reducedMotion: 'no-preference',
    });
    try {
      const page = await context.newPage();
      await page.goto(home);
      const link = page.getByRole('link', { name: 'Abrir laboratório com histórico de amostras' });
      const terminal = page.locator('#terminal');
      await terminal.evaluate(node => {
        node.addEventListener('animationstart', () => {
          const animation = node.getAnimations()[0];
          animation.pause();
          animation.currentTime = 0;
        }, { once: true });
        node.scrollIntoView({ block: 'center', behavior: 'instant' });
      });
      await expect.poll(() => terminal.evaluate(node => node.getAnimations()[0]?.playState)).toBe('paused');
      const point = await link.evaluate(node => {
        const rect = node.getClientRects()[node.getClientRects().length - 1];
        return { x: Math.round(rect.left + rect.width / 2), y: Math.floor(rect.bottom - 2) };
      });
      expect(await link.evaluate((node, { x, y }) => node.contains(document.elementFromPoint(x, y)), point)).toBe(true);
      const session = touch ? await context.newCDPSession(page) : null;
      if (session) {
        await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
      } else {
        await page.mouse.move(point.x, point.y);
        await page.mouse.down();
      }
      await terminal.evaluate(node => node.getAnimations()[0]?.finish());
      expect(await link.evaluate((node, { x, y }) => node.contains(document.elementFromPoint(x, y)), point)).toBe(true);
      if (session) {
        await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      } else {
        await page.mouse.up();
      }
      await expect(page).toHaveURL(/laboratorio\.html$/);
    } finally {
      await context.close();
    }
  });
}

test('reads the cached dossier, comparison and simulator without an active connection', async ({ page, context }) => {
  await page.goto(home);
  await offlineReady(page);
  await context.setExtraHTTPHeaders({ 'x-motornews-offline': 'true' });
  await context.setOffline(true);
  await page.getByRole('link', { name: 'Comparar AP1 e AP2' }).click();
  await expect(page.getByRole('table')).toContainText('2,2 L F22C1');
  await page.getByRole('link', { name: 'Dossiê', exact: true }).click();
  await page.getByRole('button', { name: 'Abrir simulador' }).click();
  await page.getByRole('button', { name: 'Iniciar atualização' }).click();
  await expect(page.getByRole('button', { name: 'Pausar atualização' })).toBeVisible();
  const response = await page.goto('nao-cacheado/rota');
  expect(response.status()).toBe(503);
  await expect(page.getByRole('heading', { name: 'Você está offline' })).toBeVisible();
  await page.getByRole('link', { name: 'Abrir o dossiê' }).click();
  await expect(page.getByRole('heading', { name: 'Honda S2000.' })).toBeVisible();
});

test('missing online path returns a real 404 and offers a return link', async ({ page }) => {
  const response = await page.goto('inexistente.html');
  expect(response.status()).toBe(404);
  await expect(page.getByRole('heading', { name: 'Página não encontrada' })).toBeVisible();
  await page.getByRole('link', { name: 'Retornar ao início' }).click();
  await expect(page.getByRole('heading', { name: 'Honda S2000.' })).toBeVisible();
});

test('without JavaScript the editorial content, illustration and linked chapters keep working', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
  try {
    const page = await context.newPage();
    await page.goto(home);
    await expect(page.getByRole('img', { name: /Ilustração em perfil/ })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Abrir laboratório com histórico de amostras' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Abrir simulador' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Modelo 3D' })).toHaveCount(0);
    await page.getByRole('link', { name: 'Comparar AP1 e AP2' }).click();
    await expect(page.getByRole('table')).toContainText('Não consta');
    await page.getByRole('link', { name: 'Abrir ficha técnica' }).click();
    await expect(page.getByText('Torsen', { exact: true })).toBeVisible();
  } finally {
    await context.close();
  }
});

test('3D is lazy, selected angles render different images and Escape-free dismissal restores the SVG', async ({ page }) => {
  const requests = [];
  page.on('request', req => requests.push(req.url()));
  await page.goto(home);
  expect(requests.some(url => /roadster-scene|three\.(module|core)/.test(url))).toBe(false);
  const toggle = page.getByRole('button', { name: 'Modelo 3D' });
  await toggle.click();
  const stage = page.locator('.exhibit-stage');
  await expect(stage.locator('canvas')).toBeVisible();
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  const front = await stage.screenshot();
  const rear = page.getByRole('button', { name: 'Traseira' });
  await rear.click();
  await expect(rear).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(async () => (await stage.screenshot()).equals(front)).toBe(false);
  await toggle.click();
  await expect(stage.locator('canvas')).toHaveCount(0);
  await expect(stage.getByRole('img', { name: /Ilustração/ })).toBeVisible();
});

test('WebGL unavailable uses the SVG without fetching the renderer', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (name, ...options) {
      return name.startsWith('webgl') ? null : original.call(this, name, ...options);
    };
  });
  const requests = [];
  page.on('request', req => requests.push(req.url()));
  await page.goto(home);
  await page.getByRole('button', { name: 'Modelo 3D' }).click();
  await expect(page.locator('[data-exhibit-status]')).toContainText('WebGL indisponível');
  await expect(page.locator('.exhibit-stage img')).toBeVisible();
  expect(requests.some(url => url.includes('roadster-scene'))).toBe(false);
});

test('system reduced motion disables the viewer and tears down an active model', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(home);
  await expect(page.getByRole('button', { name: 'Modelo 3D' })).toHaveCount(0);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.getByRole('button', { name: 'Modelo 3D' }).click();
  await expect(page.locator('.exhibit-stage canvas')).toBeVisible();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.locator('.exhibit-stage canvas')).toHaveCount(0);
  await expect(page.locator('.exhibit-stage img')).toBeVisible();
});

test('preferences sync across pages and reset without a reload', async ({ page, context }) => {
  await page.goto('acessibilidade.html');
  const dossier = await context.newPage();
  await dossier.goto(home);
  await page.getByLabel('Tamanho do texto').selectOption('large');
  await page.getByLabel('Aumentar contraste').check();
  await page.getByLabel('Reduzir movimento').check();
  await expect(dossier.locator('html')).toHaveAttribute('data-motion', 'reduce');
  await expect(dossier.locator('html')).toHaveAttribute('data-contrast', 'more');
  await expect(dossier.locator('html')).toHaveAttribute('data-size', 'large');
  await page.getByRole('button', { name: 'Restaurar padrões' }).click();
  await expect(page.getByLabel('Tamanho do texto')).toBeFocused();
  await expect(dossier.locator('html')).not.toHaveAttribute('data-size', 'large');
  await expect(dossier.getByRole('button', { name: 'Modelo 3D' })).toBeVisible();
});
