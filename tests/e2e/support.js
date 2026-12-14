import { createRequire } from 'node:module';
import { expect } from '@playwright/test';

const require = createRequire(import.meta.url);
export const home = 's2k_engineering_terminal.html';
export const pages = [home, 'comparativo.html', 'especificacoes.html', 'linha-do-tempo.html', 'acessibilidade.html', 'laboratorio.html', 'engenharia.html', 'caderno.html', 'revisao.html', '404.html', 'offline.html'];
export const widths = [360, 390, 414, 600, 768, 1024, 1280, 1440, 1920];

export async function axe(page) {
  await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
  const violations = await page.evaluate(async () => {
    const results = await window.axe.run({ runOnly: {
      type: 'tag',
      values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'],
    } });
    return results.violations.map(({ id, nodes }) => [id, nodes.map(node => node.target)]);
  });
  expect(violations).toEqual([]);
}

export async function doubleType(page) {
  await page.evaluate(() => {
    const nodes = [...document.body.querySelectorAll('*')].filter(node => node instanceof HTMLElement);
    const sizes = nodes.map(node => parseFloat(getComputedStyle(node).fontSize));
    nodes.forEach((node, index) => {
      if (Number.isFinite(sizes[index])) node.style.fontSize = sizes[index] * 2 + 'px';
    });
  });
}

export async function fits(page) {
  const result = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    content: document.documentElement.scrollWidth,
    clipped: [...document.querySelectorAll('.title-line')].filter(node => node.scrollWidth > node.clientWidth + 1).map(node => node.textContent),
  }));
  expect(result.content).toBeLessThanOrEqual(result.viewport + 1);
  expect(result.clipped).toEqual([]);
}

export async function offlineReady(page) {
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
}
