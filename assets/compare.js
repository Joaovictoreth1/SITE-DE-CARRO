import { matchesCategory, resultLabel } from './spec-model.js';

const form = document.querySelector('[data-compare]');
const group = form.elements.namedItem('grupo');
const complete = form.elements.namedItem('completos');
const rows = [...document.querySelectorAll('.compare-table tbody tr')];
const status = document.querySelector('[data-compare-status]');

function render() {
  let count = 0;
  for (const row of rows) {
    const visible = matchesCategory(row.dataset.category, group.value) &&
      (!complete.checked || !Object.hasOwn(row.dataset, 'incomplete'));
    row.hidden = !visible;
    if (visible) count += 1;
  }
  status.textContent = resultLabel(count);
}

form.addEventListener('change', render);
form.addEventListener('submit', event => {
  event.preventDefault();
  render();
});
form.addEventListener('reset', event => {
  event.preventDefault();
  group.value = 'todos';
  complete.checked = false;
  render();
  group.focus();
});
form.querySelector('[data-print]').addEventListener('click', () => window.print());
form.hidden = false;
render();
