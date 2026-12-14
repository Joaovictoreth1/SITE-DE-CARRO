export const storageKey = 'motornews.caderno.v1';
export const noteLimit = 280;
export const topics = Object.freeze([
  { id: 'origem', title: 'Origem do S2000', group: 'História', href: 'linha-do-tempo.html#revelacao' },
  { id: 'ap1', title: 'Geração AP1', group: 'Gerações', href: 'especificacoes.html#ap1' },
  { id: 'ap2', title: 'Geração AP2', group: 'Gerações', href: 'especificacoes.html#ap2' },
  { id: 'comparativo', title: 'Comparativo AP1 × AP2', group: 'Gerações', href: 'comparativo.html' },
  { id: 'chassi', title: 'Chassi em X-Bone', group: 'Engenharia', href: 'engenharia.html#estrutura' },
  { id: 'suspensao', title: 'Suspensão independente', group: 'Engenharia', href: 'engenharia.html#suspensao' },
  { id: 'torsen', title: 'Diferencial Torsen', group: 'Engenharia', href: 'engenharia.html#torsen' },
  { id: 'fev', title: 'Manifesto F.E.V.', group: 'Conceito', href: 'especificacoes.html#fev' },
  { id: 'terminal', title: 'Telemetria simulada', group: 'Simulação', href: 'laboratorio.html' },
]);

const known = new Set(topics.map(topic => topic.id));

export function parseNotebook(raw) {
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  const seen = new Set();
  const entries = [];
  for (const entry of parsed) {
    if (!known.has(entry?.id) || seen.has(entry.id)) continue;
    seen.add(entry.id);
    entries.push({
      id: entry.id,
      read: entry.read === true,
      note: typeof entry.note === 'string' ? entry.note.slice(0, noteLimit) : '',
    });
  }
  return entries;
}

export function addTopic(entries, id) {
  if (!known.has(id) || entries.some(entry => entry.id === id)) return entries;
  return [...entries, { id, read: false, note: '' }];
}

export function removeTopic(entries, id) {
  return entries.filter(entry => entry.id !== id);
}

export function updateTopic(entries, id, change) {
  return entries.map(entry => entry.id === id ? {
    ...entry,
    read: typeof change.read === 'boolean' ? change.read : entry.read,
    note: typeof change.note === 'string' ? change.note.slice(0, noteLimit) : entry.note,
  } : entry);
}

export function moveTopic(entries, id, direction) {
  const from = entries.findIndex(entry => entry.id === id);
  const to = from + direction;
  if (from < 0 || to < 0 || to >= entries.length || ![-1, 1].includes(direction)) return entries;
  const next = entries.slice();
  [next[from], next[to]] = [next[to], next[from]];
  return next;
}

export function readingProgress(entries) {
  return entries.filter(entry => entry.read).length + ' de ' + entries.length + ' tópicos lidos.';
}

export function visibleTopics(entries, filter) {
  if (filter === 'pendentes') return entries.filter(entry => !entry.read);
  if (filter === 'lidos') return entries.filter(entry => entry.read);
  return entries;
}
