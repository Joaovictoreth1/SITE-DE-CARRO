export const version = 'v1';
export const home = 's2k_engineering_terminal.html';
export const fallback = 'offline.html';
export const shell = [
  home,
  fallback,
  '404.html',
  'comparativo.html',
  'laboratorio.html',
  'engenharia.html',
  'caderno.html',
  'revisao.html',
  'especificacoes.html',
  'linha-do-tempo.html',
  'acessibilidade.html',
  'manifest.webmanifest',
  'assets/mark.svg',
  'assets/roadster.svg',
  'assets/icon-192.png',
  'assets/icon-512.png',
  'assets/site.css',
  'assets/pages.css',
  'assets/lab.css',
  'assets/lab.js',
  'assets/lab-model.js',
  'assets/chassis.css',
  'assets/chassis.js',
  'assets/chassis-model.js',
  'assets/notebook.css',
  'assets/notebook.js',
  'assets/notebook-model.js',
  'assets/study-model.js',
  'assets/study.css',
  'assets/study.js',
  'assets/site.js',
  'assets/exhibit.js',
  'assets/compare.js',
  'assets/specs.js',
  'assets/spec-model.js',
  'assets/preferences.js',
  'assets/page.js',
  'assets/pwa.js',
];

export function owner(scope) {
  return 'motornews:' + scope + ':';
}

export function key(scope) {
  return owner(scope) + version;
}

export function route(scope, request) {
  if (request.method !== 'GET') return null;
  const url = new URL(request.url);
  const root = new URL(scope);
  if (url.origin !== root.origin || !url.pathname.startsWith(root.pathname)) return null;
  const pathname = url.pathname.slice(root.pathname.length);
  if (request.mode === 'navigate') return pathname || home;
  return !url.search && shell.includes(pathname) ? pathname : null;
}
