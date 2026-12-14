import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { parseHTML } from 'linkedom';
import { fallback, home, key, owner, route, shell } from '../../assets/offline-cache.js';
import { angles, bodySections, cameraPosition, proportions, shellMesh } from '../../assets/roadster-geometry.js';
import { parsePreferences } from '../../assets/preferences.js';
import { matchesCategory, matchesSpec, resultLabel, tokens } from '../../assets/spec-model.js';

const directory = new URL('../../', import.meta.url);
const read = name => readFile(new URL(name, directory), 'utf8');
const parsed = async name => parseHTML(await read(name)).document;
const scope = 'https://example.test/SITE-DE-CARRO/';

test('search normalizes accents, punctuation and case without requiring word order', () => {
  assert.deepEqual(tokens('  SUSPENSÃO, traseira! 9.000 rpm '), ['suspensao', 'traseira', '9', '000', 'rpm']);
  assert(matchesSpec('Suspensão traseira revisada', 'tras, susp'));
  assert(!matchesSpec('Suspensão dianteira', 'susp traseira'));
  assert(!matchesSpec('Torsen', 'orsen'));
  assert(matchesSpec('Torsen', '...'));
});

test('group and status logic distinguish the concept from production', () => {
  assert(matchesCategory('conceito', 'todos'));
  assert(matchesCategory('chassi', 'chassi'));
  assert(!matchesCategory('conceito', 'motor'));
  assert.equal(resultLabel(0), 'Nenhuma especificação encontrada.');
  assert.equal(resultLabel(1), '1 especificação encontrada.');
  assert.equal(resultLabel(5), '5 especificações encontradas.');
});

test('preferences accept only boolean true values and tolerate malformed storage', () => {
  const none = { large: false, contrast: false, motion: false };
  for (const value of [null, undefined, '{}', 'true', 'invalid', '[]']) {
    assert.deepEqual(parsePreferences(value), none);
  }
  assert.deepEqual(parsePreferences('{"large":"true","contrast":true,"motion":1}'), {
    large: false, contrast: true, motion: false,
  });
});

test('production comparator and static cards agree about the recorded figures', async () => {
  const compare = await parsed('comparativo.html');
  const specs = await parsed('especificacoes.html');
  const dossier = await parsed(home);
  const facts = [
    ['ap1', ['2,0 L F20C', '9.000 rpm', '240 hp / 120 hp/L', '1.270 kg']],
    ['ap2', ['2,2 L F22C1', '8.200 rpm', '162 lb-ft (+6%)', '1.295 kg']],
  ];
  for (const [id, values] of facts) {
    for (const value of values) {
      assert(specs.querySelector('#' + id).textContent.includes(value), id + ' spec: ' + value);
      assert(compare.querySelector('tbody').textContent.includes(value), 'comparator: ' + value);
      assert(dossier.querySelector('#models').textContent.includes(value), 'overview: ' + value);
    }
  }
  assert.equal(compare.querySelectorAll('[data-incomplete]').length, 3);
  assert.match(specs.querySelector('#fev').textContent, /850 kW/);
  assert.doesNotMatch(compare.querySelector('tbody').textContent, /850 kW/);
});

test('local navigation and direct section anchors resolve at the project subpath', async () => {
  const pages = shell.filter(name => name.endsWith('.html'));
  const docs = new Map(await Promise.all(pages.map(async name => [name, await parsed(name)])));
  for (const [name, doc] of docs) {
    const from = new URL(name, scope);
    for (const a of doc.querySelectorAll('a[href]')) {
      const target = new URL(a.getAttribute('href'), from);
      if (target.origin !== from.origin) continue;
      const other = docs.get(target.pathname.slice(new URL(scope).pathname.length));
      assert(other, name + ' → ' + target.href);
      if (target.hash) assert(other.getElementById(target.hash.slice(1)), name + ' → ' + target.href);
    }
  }
});

test('offline shell includes all local startup dependencies but not the optional runtimes', async () => {
  assert.equal(new Set(shell).size, shell.length);
  for (const entry of shell) await readFile(new URL(entry, directory));
  for (const name of shell.filter(entry => /\.html$/.test(entry))) {
    const doc = await parsed(name);
    for (const node of doc.querySelectorAll('link[href], script[src], img[src]')) {
      assert(shell.includes(node.getAttribute('src') ?? node.getAttribute('href')), name + ': ' + node.outerHTML);
    }
  }
  assert(!shell.some(entry => /cloud|firebase|roadster-scene|vendor/.test(entry)));
  assert(shell.includes(fallback));
});

test('cache routing is scoped and excludes writes, query-string assets and external imports', () => {
  const request = (path, mode, method = 'GET') => ({ url: new URL(path, scope).href, mode, method });
  assert.equal(route(scope, request('./', 'navigate')), home);
  assert.equal(route(scope, request('comparativo.html?x=1', 'navigate')), 'comparativo.html');
  assert.equal(route(scope, request('missing.html', 'navigate')), 'missing.html');
  assert.equal(route(scope, request('assets/site.js', 'cors')), 'assets/site.js');
  assert.equal(route(scope, request('assets/site.js?v=3', 'cors')), null);
  assert.equal(route(scope, request('assets/cloud.js', 'cors')), null);
  assert.equal(route(scope, request('comparativo.html', 'navigate', 'POST')), null);
  assert.equal(route(scope, request('/SITE-DE-CARRO-not/404.html', 'navigate')), null);
  assert.equal(route(scope, request('https://example.net/SITE-DE-CARRO/404.html', 'navigate')), null);
  assert(key(scope).startsWith(owner(scope)));
  assert(!key(scope).startsWith(owner('https://example.test/')));
});

test('illustrative geometry is finite, ordered, symmetrical and indexed inside buffer bounds', () => {
  const sections = bodySections();
  assert(sections.every(([x], index) => !index || x > sections[index - 1][0]));
  assert(proportions.tire < proportions.track);
  const mesh = shellMesh();
  assert(mesh.positions.length > sections.length * 21 * 3);
  assert(mesh.positions.every(Number.isFinite));
  assert(mesh.indices.every(i => Number.isInteger(i) && i >= 0 && i < mesh.positions.length / 3));
  assert.equal(mesh.indices.length % 3, 0);
  for (let row = 0; row < mesh.positions.length / 63; row += 1) {
    const at = row * 63;
    assert(Math.abs(mesh.positions[at + 2] + mesh.positions[at + 32]) < 1e-10);
  }
  assert.equal(new Set(Object.values(angles)).size, 3);
});

test('front and rear camera presets view opposite ends of the roadster', () => {
  const [frontX] = cameraPosition(angles.front);
  const [rearX] = cameraPosition(angles.rear);
  assert(frontX > 0);
  assert(rearX < 0);
});
