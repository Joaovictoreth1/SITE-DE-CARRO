import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { parseHTML } from 'linkedom';
import {
  addTopic, moveTopic, noteLimit, parseNotebook, readingProgress, removeTopic,
  topics, updateTopic, visibleTopics,
} from '../../assets/notebook-model.js';

const starter = [
  { id: 'ap1', read: false, note: 'Rever o motor' },
  { id: 'ap2', read: true, note: 'Comparar as rodas' },
  { id: 'chassi', read: false, note: '' },
];

test('reading topics point only to real local chapters with unique keys', async () => {
  assert.equal(new Set(topics.map(topic => topic.id)).size, topics.length);
  const sources = new Map();
  for (const topic of topics) {
    assert(topic.title.length > 1);
    assert(topic.group.length > 1);
    const [file, hash] = topic.href.split('#');
    assert.match(file, /^[a-z-]+\.html$/);
    if (!sources.has(file)) {
      const markup = await readFile(new URL('../../' + file, import.meta.url), 'utf8');
      sources.set(file, parseHTML(markup).document);
    }
    if (hash) assert(sources.get(file).getElementById(hash), topic.href);
  }
});

test('parsing ignores corrupted storage, unknown topics and duplicate data', () => {
  for (const bad of [null, undefined, '[', '{}', 'false', '123']) assert.deepEqual(parseNotebook(bad), []);
  const data = [
    null,
    { id: 'unknown', read: true },
    { id: 'ap2', read: 'true', note: 12 },
    { id: 'ap1', read: true, note: 'x'.repeat(noteLimit + 5), extra: true },
    { id: 'ap2', read: true, note: 'duplicate' },
  ];
  assert.deepEqual(parseNotebook(JSON.stringify(data)), [
    { id: 'ap2', read: false, note: '' },
    { id: 'ap1', read: true, note: 'x'.repeat(noteLimit) },
  ]);
});

test('inserting and removing a known topic preserves the existing order and object values', () => {
  assert.strictEqual(addTopic(starter, 'ap1'), starter);
  assert.strictEqual(addTopic(starter, 'unknown'), starter);
  const next = addTopic(starter, 'fev');
  assert.deepEqual(next, [...starter, { id: 'fev', read: false, note: '' }]);
  assert.deepEqual(removeTopic(next, 'ap2'), [starter[0], starter[2], next[3]]);
  assert.equal(starter.length, 3);
});

test('edits preserve untouched fields and truncate notes while preserving literal text', () => {
  const value = '<b>teste</b>\n' + 'a'.repeat(noteLimit);
  const changed = updateTopic(starter, 'ap1', { note: value });
  assert.equal(changed[0].note, value.slice(0, noteLimit));
  assert(!changed[0].read);
  assert.strictEqual(changed[1], starter[1]);
  const read = updateTopic(changed, 'ap1', { read: true });
  assert.deepEqual(read[0], { id: 'ap1', read: true, note: changed[0].note });
  assert.deepEqual(updateTopic(read, 'ap1', { read: 0, note: null }), read);
  assert.equal(starter[0].note, 'Rever o motor');
});

test('moving topics by one step leaves initial state and invalid moves intact', () => {
  const next = moveTopic(starter, 'ap2', -1);
  assert.deepEqual(next, [starter[1], starter[0], starter[2]]);
  assert.deepEqual(moveTopic(next, 'ap2', 1), starter);
  for (const [id, by] of [['ap1', -1], ['chassi', 1], ['ap2', 2], ['none', 1]]) {
    assert.strictEqual(moveTopic(starter, id, by), starter);
  }
});

test('reading progress uses the whole list independently of the selected filter', () => {
  assert.deepEqual(visibleTopics(starter, 'pendentes'), [starter[0], starter[2]]);
  assert.deepEqual(visibleTopics(starter, 'lidos'), [starter[1]]);
  assert.strictEqual(visibleTopics(starter, 'todos'), starter);
  assert.equal(readingProgress(starter), '1 de 3 tópicos lidos.');
  assert.equal(readingProgress([]), '0 de 0 tópicos lidos.');
});
