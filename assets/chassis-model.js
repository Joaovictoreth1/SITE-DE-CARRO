export const components = Object.freeze(['estrutura', 'suspensao', 'distribuicao', 'torsen']);
export const schemeKey = 'componentes';

export function decodeComponents(value) {
  const selected = new Set((value ?? '').split(','));
  return components.filter(component => selected.has(component));
}

export function toggleComponent(current, component, enabled) {
  const selected = new Set(current);
  if (enabled) selected.add(component);
  else selected.delete(component);
  return components.filter(item => selected.has(item));
}

export function layerLabel(count) {
  if (!count) return 'Sem camadas destacadas.';
  return count === 1 ? '1 camada destacada.' : count + ' camadas destacadas.';
}
