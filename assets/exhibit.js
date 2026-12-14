const motion = matchMedia('(prefers-reduced-motion: reduce)');
const stage = document.querySelector('.exhibit-stage');
const view = document.querySelector('.exhibit-view');
const tools = document.querySelector('.exhibit-tools');
const toggle = document.querySelector('[data-exhibit-toggle]');
const status = document.querySelector('[data-exhibit-status]');
const angles = document.querySelector('.exhibit-angles');
let scene;
let session = 0;

function stop(message = '') {
  session += 1;
  scene?.dispose();
  scene = undefined;
  view.hidden = true;
  angles.hidden = true;
  toggle.disabled = false;
  toggle.setAttribute('aria-pressed', 'false');
  status.textContent = message;
}

function selectAngle(angle) {
  for (const control of angles.querySelectorAll('[data-angle]')) {
    control.setAttribute('aria-pressed', String(control.dataset.angle === angle));
  }
  scene?.aim(angle);
}

async function show() {
  if (motion.matches || document.documentElement.dataset.motion === 'reduce') return;
  const gl = document.createElement('canvas');
  const context = gl.getContext('webgl2', { alpha: true });
  if (!context) {
    stop('WebGL indisponível; a ilustração continua visível.');
    return;
  }
  const attempt = ++session;
  toggle.disabled = true;
  status.textContent = 'Carregando modelo local…';
  try {
    const { mountRoadster } = await import('./roadster-scene.js');
    if (attempt !== session) {
      context.getExtension('WEBGL_lose_context')?.loseContext();
      return;
    }
    view.hidden = false;
    scene = mountRoadster(view, gl, context, () => {
      if (angles.contains(document.activeElement)) toggle.focus();
      stop('A visualização foi interrompida. A ilustração está disponível.');
    });
    angles.hidden = false;
    toggle.disabled = false;
    toggle.setAttribute('aria-pressed', 'true');
    selectAngle('front');
    status.textContent = 'Modelo ilustrativo ativo.';
  } catch {
    context.getExtension('WEBGL_lose_context')?.loseContext();
    if (attempt === session) stop('Não foi possível abrir o modelo. Veja a ilustração.');
  }
}

function synchronizeMotion() {
  const reduced = motion.matches || document.documentElement.dataset.motion === 'reduce';
  if (reduced && tools.contains(document.activeElement)) {
    document.querySelector('#hero').focus();
  }
  tools.hidden = reduced;
  if (reduced) stop();
}

toggle.addEventListener('click', () => {
  if (scene) stop('Ilustração restaurada.');
  else void show();
});
angles.addEventListener('click', event => {
  const control = event.target.closest('[data-angle]');
  if (control) selectAngle(control.dataset.angle);
});
stage.addEventListener('pointermove', event => {
  if (!scene || event.pointerType !== 'mouse') return;
  const bounds = stage.getBoundingClientRect();
  scene.offset((event.clientX - bounds.left) / bounds.width - .5);
});
stage.addEventListener('pointerleave', () => scene?.offset(0));
motion.addEventListener('change', synchronizeMotion);
document.addEventListener('readingpreferences', synchronizeMotion);
synchronizeMotion();

if ('IntersectionObserver' in window) {
  const reveal = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('arrived');
      reveal.unobserve(entry.target);
    }
  }, { threshold: .15 });
  document.querySelectorAll('[data-reveal]').forEach(node => reveal.observe(node));
}
