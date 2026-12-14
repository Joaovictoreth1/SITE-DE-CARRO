import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { fallback, key, owner, route, shell } from '../../assets/offline-cache.js';

const scope = 'https://example.test/SITE-DE-CARRO/';
const source = await readFile(new URL('../../sw.js', import.meta.url), 'utf8');

function harness({ network, keys = [] } = {}) {
  const events = new Map();
  const stores = new Map();
  const installed = [];
  const deleted = [];
  let claimed = 0;
  let skipped = 0;

  async function open(name) {
    if (!stores.has(name)) stores.set(name, new Map());
    const store = stores.get(name);
    return {
      match: async url => store.get(url)?.clone(),
      addAll: async urls => {
        installed.push(...urls);
        for (const url of urls) {
          store.set(url, new Response(url.endsWith(fallback) ? '<html><head></head><body>Offline</body></html>' : url));
        }
      },
    };
  }

  const caches = {
    open,
    keys: async () => [...keys, ...stores.keys()],
    delete: async name => { deleted.push(name); },
  };
  const self = {
    registration: { scope },
    clients: { claim: async () => { claimed += 1; } },
    skipWaiting: async () => { skipped += 1; },
    addEventListener: (type, handler) => events.set(type, handler),
  };
  runInNewContext(source.replace(/^import[^\n]+\n/, ''), {
    URL,
    Response,
    caches,
    self,
    fallback,
    key,
    owner,
    route,
    shell,
    fetch: network ?? (async () => { throw new TypeError('offline'); }),
  });

  function emit(type, input = {}) {
    let pending;
    events.get(type)({
      ...input,
      waitUntil: promise => { pending = promise; },
      respondWith: promise => { pending = promise; },
    });
    return pending;
  }

  return { emit, installed, deleted, claimed: () => claimed, skipped: () => skipped };
}

const get = (path, mode = 'navigate', method = 'GET') => ({
  request: { url: new URL(path, scope).href, mode, method },
});

test('installation requests only the declared project shell and does not take over immediately', async () => {
  const worker = harness();
  await worker.emit('install');
  assert.deepEqual(worker.installed, shell.map(path => scope + path));
  assert.equal(worker.claimed(), 0);
  assert.equal(worker.skipped(), 0);
});

test('activation removes only obsolete revisions belonging to this exact scope', async () => {
  const obsolete = owner(scope) + 'previous';
  const same = key(scope);
  const adjacent = owner('https://example.test/another/') + 'previous';
  const worker = harness({ keys: [obsolete, same, adjacent, 'unrelated'] });
  await worker.emit('activate');
  assert.deepEqual(worker.deleted, [obsolete]);
  assert.equal(worker.claimed(), 1);
});

test('only the literal confirmation command permits a waiting worker to activate', async () => {
  const worker = harness();
  assert.equal(worker.emit('message', { data: {} }), undefined);
  assert.equal(worker.emit('message', { data: 'force' }), undefined);
  assert.equal(worker.skipped(), 0);
  await worker.emit('message', { data: 'activate-update' });
  assert.equal(worker.skipped(), 1);
});

test('cached documents win over network while cloud and foreign routes are never intercepted', async () => {
  const requests = [];
  const worker = harness({ network: async request => {
    requests.push(request.url);
    return new Response('online');
  } });
  await worker.emit('install');
  const known = await worker.emit('fetch', get('comparativo.html?group=chassi'));
  assert.equal(await known.text(), scope + 'comparativo.html');
  const unknown = await worker.emit('fetch', get('novidade.html'));
  assert.equal(await unknown.text(), 'online');
  assert.deepEqual(requests, [scope + 'novidade.html']);
  for (const input of [
    get('assets/cloud.js', 'cors'),
    get('assets/vendor/three.module.js', 'cors'),
    get('https://example.net/service', 'cors'),
    get('comparativo.html', 'navigate', 'POST'),
  ]) assert.equal(worker.emit('fetch', input), undefined);
});

test('offline miss returns a usable base on nested routes and does not replace non-document errors', async () => {
  const worker = harness();
  await worker.emit('install');
  const response = await worker.emit('fetch', get('inexistente/a/b'));
  assert.equal(response.status, 503);
  assert.equal(response.headers.get('Content-Type'), 'text/html; charset=utf-8');
  assert.equal(await response.text(), '<html><head><base href="' + scope + '"></head><body>Offline</body></html>');
  const empty = harness();
  await assert.rejects(empty.emit('fetch', get('assets/site.js', 'cors')), /offline/);
});
