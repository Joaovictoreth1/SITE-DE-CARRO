import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { parseHTML } from 'linkedom';
import { setupPreferences, storageKey } from '../../assets/preferences.js';

const markup = await readFile(new URL('../../acessibilidade.html', import.meta.url), 'utf8');

function harness({ raw = null, blocked = false, withForm = true } = {}) {
  const { document, Event } = parseHTML(withForm ? markup : '<html><body></body></html>');
  const form = document.querySelector('[data-preferences]');
  const inputs = form ? Object.fromEntries([...form.querySelectorAll('[name]')].map(input => [input.name, input])) : {};
  const writes = [];
  const handlers = new Map();
  let effects = 0;
  if (form) {
    Object.defineProperty(form, 'elements', { value: { namedItem: name => inputs[name] } });
    for (const [name, input] of Object.entries(inputs)) {
      if (name === 'size') Object.defineProperty(input, 'value', { writable: true });
    }
  }
  document.addEventListener('readingpreferences', () => { effects += 1; });
  const browser = {
    Event,
    addEventListener: (type, handler) => handlers.set(type, handler),
    get localStorage() {
      if (blocked) throw new Error('storage blocked');
      return {
        getItem(key) {
          assert.equal(key, storageKey);
          return raw;
        },
        setItem(key, value) {
          assert.equal(key, storageKey);
          writes.push(JSON.parse(value));
        },
      };
    },
  };
  setupPreferences(document, browser);
  return {
    root: document.documentElement,
    status: document.querySelector('[data-preferences-status]'),
    form,
    inputs,
    writes,
    effects: () => effects,
    sync: (key, newValue) => handlers.get('storage')({ key, newValue }),
    trigger: type => {
      const event = new Event(type, { cancelable: true });
      form.dispatchEvent(event);
      return event;
    },
  };
}

test('persisted preferences populate the root and native form controls in one render', () => {
  const env = harness({ raw: '{"large":true,"motion":true}' });
  assert.equal(env.form.hidden, false);
  assert.equal(env.inputs.size.value, 'large');
  assert.equal(env.inputs.motion.checked, true);
  assert.equal(env.inputs.contrast.checked, false);
  assert.equal(env.root.dataset.size, 'large');
  assert.equal(env.root.dataset.motion, 'reduce');
  assert.equal(env.effects(), 1);
  assert.deepEqual(env.writes, []);
});

test('changing one preference saves all current values and storage reset leaves other keys alone', () => {
  const env = harness({ raw: '{"large":true}' });
  env.inputs.contrast.checked = true;
  assert(env.trigger('submit').defaultPrevented);
  assert.deepEqual(env.writes, [{ large: true, contrast: true, motion: false }]);
  assert.equal(env.root.dataset.contrast, 'more');
  env.sync('another-key', '{}');
  assert.equal(env.root.dataset.contrast, 'more');
  env.sync(null, null);
  assert(!env.root.hasAttribute('data-size'));
  assert(!env.root.hasAttribute('data-contrast'));
  assert.equal(env.inputs.size.value, 'normal');
  assert.equal(env.writes.length, 1);
});

test('pages without a form apply preference events and inaccessible storage keeps in-page controls useful', () => {
  const readOnly = harness({ withForm: false });
  readOnly.sync(storageKey, '{"motion":true}');
  assert.equal(readOnly.root.dataset.motion, 'reduce');
  const blocked = harness({ blocked: true });
  blocked.inputs.motion.checked = true;
  blocked.trigger('change');
  assert.equal(blocked.root.dataset.motion, 'reduce');
  assert.match(blocked.status.textContent, /Armazenamento indisponível/);
  assert.deepEqual(blocked.writes, []);
});
