import { components, decodeComponents, layerLabel, schemeKey, toggleComponent } from './chassis-model.js';

const explorer = document.querySelector('[data-explorer]');
const svg = explorer.querySelector('svg');
const buttons = [...explorer.querySelectorAll('[data-component]')];
const reset = explorer.querySelector('[data-layer-reset]');
const share = explorer.querySelector('[data-layer-share]');
const status = explorer.querySelector('[data-layer-status]');
const output = explorer.querySelector('[data-layer-output]');
let selected;

function read() {
  return decodeComponents(new URL(location.href).searchParams.get(schemeKey));
}

function render() {
  buttons.forEach(button => {
    const active = selected.includes(button.dataset.component);
    button.setAttribute('aria-pressed', String(active));
  });
  components.forEach(component => {
    svg.querySelector('[data-drawing="' + component + '"]').classList.toggle('selected', selected.includes(component));
  });
  status.textContent = layerLabel(selected.length);
  output.hidden = true;
  output.value = '';
}

function apply(values) {
  selected = values;
  const url = new URL(location.href);
  if (selected.length) url.searchParams.set(schemeKey, selected.join(','));
  else url.searchParams.delete(schemeKey);
  if (url.href !== location.href) history.pushState(null, '', url);
  render();
}

buttons.forEach(button => button.addEventListener('click', () => {
  const component = button.dataset.component;
  apply(toggleComponent(selected, component, !selected.includes(component)));
}));
reset.addEventListener('click', () => {
  apply([]);
  buttons[0].focus();
});
share.addEventListener('click', () => {
  if (!output.hidden) {
    output.hidden = true;
    output.value = '';
    return;
  }
  output.value = location.href;
  output.hidden = false;
  output.focus();
  output.select();
});
window.addEventListener('popstate', () => {
  selected = read();
  render();
});
selected = read();
explorer.querySelector('[data-layer-controls]').hidden = false;
render();
