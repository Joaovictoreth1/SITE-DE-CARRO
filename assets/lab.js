import { csv, initial, limit, points, record, sample, statistics } from './lab-model.js';

const controls = document.querySelector('[data-lab-controls]');
const toggle = controls.querySelector('[data-lab-toggle]');
const step = controls.querySelector('[data-lab-step]');
const clear = controls.querySelector('[data-lab-clear]');
const download = controls.querySelector('[data-lab-download]');
const metric = document.querySelector('#lab-metric');
const volume = document.querySelector('#lab-volume');
const status = controls.querySelector('[role="status"]');
const chart = document.querySelector('[data-lab-chart]');
const line = chart.querySelector('polyline');
const dot = chart.querySelector('circle');
const list = document.querySelector('[data-lab-samples]');
const empty = document.querySelector('[data-lab-empty]');
const stats = document.querySelector('[data-lab-stats]');
const current = document.querySelector('[data-lab-current]');
const number = new Intl.NumberFormat('pt-BR');
const measurement = {
  rpm: { range: [1000, 9000], unit: ' rpm', label: 'Rotação simulada' },
  temperature: { range: [80, 110], unit: ' °C', label: 'Temperatura simulada' },
};
let history = [];
let timer;
let renderedMetric;

function display(value, key) {
  return number.format(value) + measurement[key].unit;
}

function renderChart(key) {
  const { range, label } = measurement[key];
  const curve = points(history, key, range);
  line.setAttribute('points', curve);
  if (curve) {
    const [x, y] = curve.split(' ').at(-1).split(',');
    dot.setAttribute('cx', x);
    dot.setAttribute('cy', y);
  }
  dot.toggleAttribute('hidden', !curve);
  if (renderedMetric !== key) {
    chart.setAttribute('aria-label', label + ' (consulte também a tabela de amostras).');
    document.querySelector('[data-lab-low]').textContent = display(range[0], key);
    document.querySelector('[data-lab-high]').textContent = display(range[1], key);
    renderedMetric = key;
  }
}

function renderTable() {
  const rows = history.slice(-Number(volume.value)).map((entry, index, entries) => {
    const row = document.createElement('tr');
    const label = document.createElement('th');
    label.scope = 'row';
    label.textContent = number.format(history.length - entries.length + index + 1);
    row.append(label);
    for (const key of ['rpm', 'temperature']) {
      const cell = document.createElement('td');
      cell.textContent = display(entry[key], key);
      row.append(cell);
    }
    return row;
  });
  list.replaceChildren(...rows);
  empty.hidden = history.length !== 0;
}

function render() {
  const key = metric.value;
  const last = history.at(-1) ?? initial;
  for (const attribute of ['rpm', 'temperature']) {
    current.querySelector('[data-reading="' + attribute + '"]').textContent = display(last[attribute], attribute);
  }
  renderChart(key);
  const result = statistics(history, key);
  for (const label of ['minimum', 'maximum', 'average']) {
    stats.querySelector('[data-stat="' + label + '"]').textContent = result ? display(result[label], key) : '—';
  }
  renderTable();
  clear.disabled = !history.length;
  download.disabled = !history.length;
}

function append() {
  history = record(history, sample());
  render();
}

function pause(message) {
  window.clearInterval(timer);
  timer = undefined;
  toggle.textContent = 'Iniciar sequência';
  step.disabled = false;
  if (message) status.textContent = message;
}

toggle.addEventListener('click', () => {
  if (timer !== undefined) {
    pause('Sequência pausada.');
    return;
  }
  append();
  timer = window.setInterval(append, 850);
  toggle.textContent = 'Pausar sequência';
  step.disabled = true;
  status.textContent = 'Sequência em execução.';
});
step.addEventListener('click', () => {
  append();
  status.textContent = 'Amostra adicionada. Janela: ' + history.length + ' de ' + limit + '.';
});
clear.addEventListener('click', () => {
  pause();
  history = [];
  render();
  step.focus();
  status.textContent = 'Amostras apagadas.';
});
metric.addEventListener('change', render);
volume.addEventListener('change', renderTable);
download.addEventListener('click', () => {
  const url = URL.createObjectURL(new Blob([csv(history)], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'motornews-telemetria-simulada.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && timer !== undefined) pause('Sequência pausada ao sair da página.');
});
window.addEventListener('pagehide', () => pause());
controls.hidden = false;
document.querySelector('[data-lab-workbench]').hidden = false;
render();
