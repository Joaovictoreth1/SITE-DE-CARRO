export function tokens(value) {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
}

export function matchesSpec(text, query) {
  const words = tokens(text);
  return tokens(query).every(term => words.some(word => word.startsWith(term)));
}

export function matchesCategory(category, selected) {
  return selected === 'todos' || category === selected;
}

export function resultLabel(count) {
  if (count === 0) return 'Nenhuma especificação encontrada.';
  return count === 1 ? '1 especificação encontrada.' : count + ' especificações encontradas.';
}
