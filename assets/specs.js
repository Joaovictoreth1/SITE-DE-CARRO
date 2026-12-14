import { matchesCategory, matchesSpec, resultLabel } from './spec-model.js';

const form = document.querySelector('[data-spec-filter]');
const groups = [...document.querySelectorAll('.spec-group')];
const query = form.elements.namedItem('q');
const category = form.elements.namedItem('grupo');
const status = document.querySelector('[data-spec-status]');
const links = document.querySelector('[data-spec-links]');

function render() {
  let count = 0;
  for (const group of groups) {
    let visible = false;
    for (const spec of group.querySelectorAll('[data-category]')) {
      const show = matchesCategory(spec.dataset.category, category.value) &&
        matchesSpec(group.id + ' ' + spec.textContent, query.value);
      spec.hidden = !show;
      if (show) {
        count += 1;
        visible = true;
      }
    }
    group.hidden = !visible;
  }
  status.textContent = resultLabel(count);
}

function clear() {
  query.value = '';
  category.value = 'todos';
  render();
}

form.addEventListener('submit', event => {
  event.preventDefault();
  render();
});
form.addEventListener('reset', event => {
  event.preventDefault();
  clear();
  query.focus();
});
query.addEventListener('input', render);
category.addEventListener('change', render);
links.addEventListener('click', event => {
  const link = event.target.closest('a');
  if (!link || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
  const target = document.getElementById(link.hash.slice(1));
  if (target.hidden) clear();
  target.focus({ preventScroll: true });
});
window.addEventListener('hashchange', () => {
  const target = groups.find(group => '#' + group.id === location.hash);
  if (target?.hidden) {
    clear();
    target.scrollIntoView();
  }
});
form.hidden = false;
render();
