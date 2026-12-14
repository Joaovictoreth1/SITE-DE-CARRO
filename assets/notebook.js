import {
  addTopic, moveTopic, noteLimit, parseNotebook, readingProgress, removeTopic, storageKey,
  topics, updateTopic, visibleTopics,
} from './notebook-model.js';

const panel = document.querySelector('[data-notebook]');
const template = document.querySelector('#reading-item');
const list = document.querySelector('[data-reading-list]');
const form = document.querySelector('[data-reading-add]');
const select = form.elements.namedItem('topic');
const filter = document.querySelector('#reading-filter');
const empty = document.querySelector('[data-reading-empty]');
const progress = document.querySelector('[data-reading-progress]');
const status = document.querySelector('[data-reading-status]');
const print = document.querySelector('[data-reading-print]');
const printList = document.querySelector('[data-print-list]');
const lookup = new Map(topics.map(item => [item.id, item]));
let entries;
let persistent = true;

function load() {
  try {
    return parseNotebook(localStorage.getItem(storageKey));
  } catch {
    persistent = false;
    return [];
  }
}

function save(message) {
  try {
    if (persistent) localStorage.setItem(storageKey, JSON.stringify(entries));
  } catch {
    persistent = false;
  }
  if (message || !persistent) {
    status.textContent = persistent ? message : (message ? message + ' ' : '') + 'Alterações apenas nesta página.';
  }
}

function placeOptions() {
  const current = select.value;
  select.replaceChildren();
  for (const item of topics) {
    if (entries.some(entry => entry.id === item.id)) continue;
    const option = new Option(item.group + ' · ' + item.title, item.id);
    select.add(option);
  }
  if (!select.options.length) select.add(new Option('Todos os tópicos estão no caderno', ''));
  if ([...select.options].some(option => option.value === current)) select.value = current;
  form.querySelector('button').disabled = !select.value;
}

function makeEntry(entry) {
  const { id, note, read } = entry;
  const item = lookup.get(id);
  const row = template.content.firstElementChild.cloneNode(true);
  row.dataset.topic = id;
  const link = row.querySelector('a');
  link.href = item.href;
  link.textContent = item.title;
  row.querySelector('[data-item-group]').textContent = item.group;
  const textarea = row.querySelector('textarea');
  textarea.id = 'note-' + id;
  textarea.maxLength = noteLimit;
  textarea.value = note;
  row.querySelector('[data-note-label]').htmlFor = textarea.id;
  row.querySelector('[data-note-label]').textContent = 'Nota: ' + item.title;
  const checkbox = row.querySelector('[type="checkbox"]');
  checkbox.checked = read;
  row.querySelector('[data-read-label]').textContent = 'Marcar como lido: ' + item.title;
  const index = entries.indexOf(entry);
  row.querySelector('[data-action="up"]').disabled = index === 0;
  row.querySelector('[data-action="down"]').disabled = index === entries.length - 1;
  return row;
}

function renderPrint() {
  printList.replaceChildren(...entries.map(entry => {
    const section = document.createElement('li');
    const title = document.createElement('strong');
    const state = document.createElement('p');
    const note = document.createElement('p');
    title.textContent = lookup.get(entry.id).title;
    state.textContent = entry.read ? 'Lido' : 'Pendente';
    note.textContent = entry.note;
    section.append(title, state, note);
    return section;
  }));
}

function focusTopic(id, control) {
  const row = [...list.children].find(item => item.dataset.topic === id);
  const target = row?.querySelector(control);
  if (target && !target.disabled) target.focus();
  else if (row) row.querySelector('a').focus();
  else if (!form.querySelector('button').disabled) select.focus();
  else filter.focus();
}

function render() {
  const visible = visibleTopics(entries, filter.value);
  list.replaceChildren(...visible.map(makeEntry));
  empty.hidden = Boolean(visible.length);
  empty.textContent = entries.length ? 'Nenhum tópico neste filtro.' : 'Seu caderno está vazio.';
  progress.textContent = readingProgress(entries);
  print.disabled = !entries.length;
  placeOptions();
  renderPrint();
}

form.addEventListener('submit', event => {
  event.preventDefault();
  const id = select.value;
  if (!id) return;
  entries = addTopic(entries, id);
  if (filter.value === 'lidos') filter.value = 'todos';
  save('Tópico adicionado.');
  render();
  focusTopic(id, 'a');
});
filter.addEventListener('change', render);
list.addEventListener('change', event => {
  const checkbox = event.target.closest('input[type="checkbox"]');
  if (!checkbox) return;
  const id = checkbox.closest('[data-topic]').dataset.topic;
  entries = updateTopic(entries, id, { read: checkbox.checked });
  save(checkbox.checked ? 'Tópico marcado como lido.' : 'Tópico marcado como pendente.');
  render();
  focusTopic(id, 'input');
});
list.addEventListener('input', event => {
  const note = event.target.closest('textarea');
  if (!note) return;
  const id = note.closest('[data-topic]').dataset.topic;
  entries = updateTopic(entries, id, { note: note.value });
  save();
  renderPrint();
});
list.addEventListener('click', event => {
  const action = event.target.closest('[data-action]');
  if (!action) return;
  const id = action.closest('[data-topic]').dataset.topic;
  const key = action.dataset.action;
  const next = action.closest('li').nextElementSibling?.dataset.topic;
  if (key === 'remove') {
    entries = removeTopic(entries, id);
    save('Tópico removido.');
    render();
    focusTopic(next, 'a');
  } else {
    entries = moveTopic(entries, id, key === 'up' ? -1 : 1);
    save('Ordem de leitura atualizada.');
    render();
    focusTopic(id, '[data-action="' + key + '"]');
  }
});
print.addEventListener('click', () => window.print());
window.addEventListener('storage', event => {
  if (!persistent || (event.key !== storageKey && event.key !== null)) return;
  const active = document.activeElement;
  const id = active.closest('[data-topic]')?.dataset.topic;
  const wasNote = active.matches('textarea');
  const wasRead = active.matches('[type="checkbox"]');
  const action = active.dataset.action;
  entries = parseNotebook(event.newValue);
  render();
  if (id) focusTopic(id, wasNote ? 'textarea' : wasRead ? 'input' : action ? '[data-action="' + action + '"]' : 'a');
  status.textContent = 'Caderno atualizado por outra aba.';
});

entries = load();
panel.hidden = false;
render();
if (!persistent) status.textContent = 'Armazenamento indisponível. Alterações apenas nesta página.';
