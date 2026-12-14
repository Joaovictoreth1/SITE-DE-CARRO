import assert from 'node:assert/strict';
import { test } from 'node:test';
import { components, decodeComponents, layerLabel, toggleComponent } from '../../assets/chassis-model.js';
import { csv, initial, limit, points, record, sample, statistics } from '../../assets/lab-model.js';

test('earliest and latest generator values stay within the existing simulator limits', () => {
  assert.deepEqual(sample(() => 0), { rpm: 1000, temperature: 80 });
  assert.deepEqual(sample(() => 1 - Number.EPSILON), { rpm: 9000, temperature: 110 });
  const sequence = [.75, .25];
  assert.deepEqual(sample(() => sequence.shift()), { rpm: 7000, temperature: 87 });
  assert.deepEqual(initial, { rpm: 1200, temperature: 85 });
});

test('recording keeps only the latest window without mutating the old list', () => {
  const original = Array.from({ length: limit }, (_, i) => ({ rpm: 1000 + i, temperature: 85 }));
  const next = record(original, { rpm: 2000, temperature: 90 });
  assert.equal(next.length, limit);
  assert.equal(original[0].rpm, 1000);
  assert.equal(original.at(-1).rpm, 1000 + limit - 1);
  assert.equal(next[0].rpm, 1001);
  assert.equal(next.at(-1).rpm, 2000);
});

test('statistics and chart use the selected metric and handle an empty window', () => {
  const values = [{ rpm: 1000, temperature: 110 }, { rpm: 9000, temperature: 80 }, { rpm: 1000, temperature: 81 }];
  assert.equal(statistics([], 'rpm'), null);
  assert.equal(points([], 'rpm', [1000, 9000]), '');
  assert.deepEqual(statistics(values, 'rpm'), { minimum: 1000, maximum: 9000, average: 3667 });
  assert.deepEqual(statistics(values, 'temperature'), { minimum: 80, maximum: 110, average: 90 });
  assert.equal(points(values.slice(0, 1), 'rpm', [1000, 9000]), '150.00,110.00');
  assert.equal(points(values, 'rpm', [1000, 9000]), '12.00,110.00 150.00,12.00 288.00,110.00');
  assert.equal(points(values, 'temperature', [80, 110]), '12.00,12.00 150.00,110.00 288.00,106.73');
});

test('CSV contains only numbered simulated observations and their units', () => {
  assert.equal(csv([]), 'leitura;rpm_simulado;temperatura_simulada_c');
  assert.equal(csv([{ rpm: 1000, temperature: 80 }, { rpm: 9000, temperature: 110 }]),
    'leitura;rpm_simulado;temperatura_simulada_c\r\n1;1000;80\r\n2;9000;110');
});

test('shareable chassis layers discard invalid values and use document order', () => {
  assert.deepEqual(decodeComponents(null), []);
  assert.deepEqual(decodeComponents('torsen,estrutura,unknown,torsen'), ['estrutura', 'torsen']);
  assert.deepEqual(decodeComponents(components.join(',')), components);
  const original = ['suspensao'];
  assert.deepEqual(toggleComponent(original, 'estrutura', true), ['estrutura', 'suspensao']);
  assert.deepEqual(toggleComponent(original, 'suspensao', false), []);
  assert.deepEqual(toggleComponent(original, 'unknown', true), ['suspensao']);
  assert.deepEqual(original, ['suspensao']);
  assert.equal(layerLabel(0), 'Sem camadas destacadas.');
  assert.equal(layerLabel(1), '1 camada destacada.');
  assert.equal(layerLabel(4), '4 camadas destacadas.');
});
