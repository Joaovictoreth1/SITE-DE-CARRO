import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { parseHTML } from 'linkedom';
import { advance, createRound, currentQuestion, questions, results, retryMisses, submitAnswer } from '../../assets/study-model.js';

function answer(round, choice) {
  return advance(submitAnswer(round, choice));
}

test('each quiz question has a distinct identifier, distinct options and a valid answer', () => {
  assert.equal(new Set(questions.map(question => question.id)).size, questions.length);
  for (const question of questions) {
    assert(question.prompt.endsWith('?'));
    assert(question.explanation.length > 20);
    assert.equal(new Set(question.options).size, question.options.length);
    assert(question.options[question.answer], question.id);
  }
});

test('every review source resolves locally and every topic selector maps to the bank', async () => {
  const docs = new Map();
  for (const question of questions) {
    const [path, anchor] = question.source.split('#');
    assert.match(path, /^[a-z-]+\.html$/);
    if (!docs.has(path)) {
      const html = await readFile(new URL('../../' + path, import.meta.url), 'utf8');
      docs.set(path, parseHTML(html).document);
    }
    if (anchor) assert(docs.get(path).getElementById(anchor), question.source);
  }
  const review = await readFile(new URL('../../revisao.html', import.meta.url), 'utf8');
  const options = [...parseHTML(review).document.querySelectorAll('#study-group option')];
  assert.deepEqual(options.slice(1).map(option => option.textContent), [...new Set(questions.map(question => question.group))]);
});

test('question sets are ordered, topic-specific and independent', () => {
  const all = createRound();
  assert.deepEqual(all.questionIds, questions.map(question => question.id));
  const history = createRound('História');
  assert.deepEqual(history.questionIds, ['origem']);
  const missing = createRound('desconhecido');
  assert.equal(currentQuestion(missing), null);
  assert.deepEqual(results(missing), []);
  assert.notStrictEqual(all.answers, history.answers);
});

test('answers cannot be skipped, overwritten or supplied by invalid values', () => {
  const round = createRound('Gerações');
  assert.strictEqual(advance(round), round);
  for (const value of [null, '0', -1, 1.1, 3, Infinity, NaN]) {
    assert.strictEqual(submitAnswer(round, value), round);
  }
  const submitted = submitAnswer(round, 1);
  assert.deepEqual(round.answers, {});
  assert.deepEqual(submitted.answers, { motor: 1 });
  assert.strictEqual(submitAnswer(submitted, 2), submitted);
  assert.equal(currentQuestion(advance(submitted)).id, 'giro');
});

test('final grading preserves order and retry isolates misses without modifying the old grade', () => {
  let round = createRound('Gerações');
  round = answer(round, 1);
  round = answer(round, 0);
  round = answer(round, 1);
  assert(round.finished);
  assert.equal(currentQuestion(round), null);
  assert.strictEqual(advance(round), round);
  assert.strictEqual(submitAnswer(round, 0), round);
  assert.deepEqual(results(round).map(row => [row.question.id, row.choice, row.correct]), [
    ['motor', 1, true],
    ['giro', 0, false],
    ['rodas', 1, false],
  ]);
  let retry = retryMisses(round);
  assert.deepEqual(retry.questionIds, ['giro', 'rodas']);
  assert.deepEqual(retry.answers, {});
  retry = answer(retry, 2);
  retry = answer(retry, 0);
  assert(retry.finished);
  assert(results(retry).every(row => row.correct));
  assert.equal(results(round).filter(row => !row.correct).length, 2);
  assert.deepEqual(retryMisses(retry).questionIds, []);
});
