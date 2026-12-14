import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

const code = (await readFile(new URL('../../assets/cloud.js', import.meta.url), 'utf8'))
  .replace(/^import[^\n]+\n/gm, '')
  .replace(/^export /gm, '');

function harness(user = null, overrides = {}) {
  const calls = [];
  const auth = { currentUser: user };
  const firebaseConfig = Object.freeze({ projectId: 'unit-test-project' });
  function spy(name, value) {
    return (...args) => {
      calls.push([name, ...args]);
      return value;
    };
  }
  const result = runInNewContext(code + '\n({ watchSession, authenticate, endSession, saveTelemetry })', {
    firebaseConfig,
    initializeApp: spy('initialize', 'app'),
    getAuth: spy('auth', auth),
    getFirestore: spy('db', 'db'),
    onAuthStateChanged: spy('watch', 'unsubscribe'),
    signInWithEmailAndPassword: spy('login', 'signed-in'),
    createUserWithEmailAndPassword: spy('register', 'created'),
    signOut: spy('logout', 'signed-out'),
    collection: spy('collection', 'collection-ref'),
    addDoc: spy('addDoc', 'saved'),
    ...overrides,
  });
  return { calls, auth, api: result, firebaseConfig };
}

test('default project initializes once and shares one authentication session', () => {
  const { calls, api, auth, firebaseConfig } = harness();
  assert.deepEqual(calls, [['initialize', firebaseConfig], ['auth', 'app'], ['db', 'app']]);
  const notify = () => {};
  assert.equal(api.watchSession(notify), 'unsubscribe');
  assert.deepEqual(calls.at(-1), ['watch', auth, notify]);
  assert.equal(api.endSession(), 'signed-out');
  assert.deepEqual(calls.at(-1), ['logout', auth]);
});

test('login and signup preserve the provided test credentials and select the correct SDK methods', () => {
  const { calls, api, auth } = harness();
  assert.equal(api.authenticate('a@example.test', 'test-only', 'register'), 'created');
  assert.equal(api.authenticate('b@example.test', 'test-only', 'login'), 'signed-in');
  assert.deepEqual(calls.slice(-2), [
    ['register', auth, 'a@example.test', 'test-only'],
    ['login', auth, 'b@example.test', 'test-only'],
  ]);
});

test('no cloud record is written when the session is absent or anonymous', async () => {
  for (const user of [null, { isAnonymous: true }]) {
    const { calls, api } = harness(user);
    await assert.rejects(api.saveTelemetry('a@example.test'), { code: 'auth/unauthenticated' });
    assert(!calls.some(([method]) => method === 'collection' || method === 'addDoc'));
  }
});

test('explicit records reuse the original collection layout and runtime app id', () => {
  const { calls, api } = harness({ isAnonymous: false }, {
    __app_id: 'test-namespace',
    __firebase_config: '{"projectId":"override-test-project"}',
  });
  assert.equal(calls[0][1].projectId, 'override-test-project');
  assert.equal(api.saveTelemetry('a@example.test'), 'saved');
  assert.deepEqual(calls.at(-2), ['collection', 'db', 'artifacts', 'test-namespace', 'public', 'data', 'telemetry']);
  const [action, ref, payload] = calls.at(-1);
  assert.equal(action, 'addDoc');
  assert.equal(ref, 'collection-ref');
  assert.equal(payload.email, 'a@example.test');
  assert.equal(payload.status, 'active');
  assert.equal(payload.node, 'FEV-01');
  assert.equal(new Date(payload.timestamp).toISOString(), payload.timestamp);
});
