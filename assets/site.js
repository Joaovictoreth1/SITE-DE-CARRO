const mobileMenu = document.querySelector('.mobile-menu');
const menuToggle = mobileMenu.querySelector('summary');
const header = document.querySelector('.site-header');
const navLinks = Array.from(document.querySelectorAll('[data-section-nav] a'));
const targets = [...new Set(navLinks.map(link => link.hash))].map(hash => document.querySelector(hash));

function updateNavigation() {
  const readingLine = header.offsetHeight + Math.min(window.innerHeight / 5, 120);
  let current = targets[0];
  for (const section of targets) {
    if (section.getBoundingClientRect().top <= readingLine) current = section;
  }
  if (window.scrollY > 0 && Math.ceil(window.scrollY + window.innerHeight) >= document.documentElement.scrollHeight) {
    current = targets.at(-1);
  }
  for (const link of navLinks) {
    if (link.hash === '#' + current.id) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
}

let navFrame = 0;
function queueNavigation() {
  if (navFrame) return;
  navFrame = requestAnimationFrame(() => {
    navFrame = 0;
    updateNavigation();
  });
}

updateNavigation();
window.addEventListener('scroll', queueNavigation, { passive: true });
window.addEventListener('resize', queueNavigation);
window.addEventListener('hashchange', queueNavigation);
window.addEventListener('pageshow', queueNavigation);
mobileMenu.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || !mobileMenu.open) return;
  event.preventDefault();
  mobileMenu.open = false;
  menuToggle.focus();
});
mobileMenu.addEventListener('click', event => {
  const link = event.target.closest('a');
  if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  mobileMenu.open = false;
  document.querySelector(link.hash).focus({ preventScroll: true });
});
window.matchMedia('(max-width: 48rem)').addEventListener('change', ({ matches }) => {
  if (!matches) mobileMenu.open = false;
});

const simulator = document.querySelector('#simulator');
const account = document.querySelector('#account');
const simulationToggle = document.querySelector('#simulation-toggle');
const numberFormat = new Intl.NumberFormat('pt-BR');
let ticker;

function stopSimulation() {
  window.clearInterval(ticker);
  ticker = undefined;
  simulationToggle.textContent = 'Iniciar atualização';
}

function updateSimulation() {
  const rpm = 1000 + Math.floor(Math.random() * 8001);
  const temperature = 80 + Math.floor(Math.random() * 31);
  document.querySelector('#rpm').textContent = numberFormat.format(rpm);
  document.querySelector('#rpm-meter').value = rpm;
  document.querySelector('#temperature').textContent = temperature;
  document.querySelector('#temp-meter').value = temperature;
}

simulationToggle.addEventListener('click', () => {
  if (ticker !== undefined) {
    stopSimulation();
    return;
  }
  updateSimulation();
  ticker = window.setInterval(updateSimulation, 850);
  simulationToggle.textContent = 'Pausar atualização';
});
simulator.addEventListener('close', () => {
  if (!simulator.open) stopSimulation();
});
document.querySelector('[data-open-simulator]').addEventListener('click', () => {
  stopSimulation();
  simulator.showModal();
});
document.querySelector('[data-open-account]').addEventListener('click', () => {
  account.showModal();
  getCloud().catch(() => {});
});
document.querySelector('.terminal-actions').hidden = false;

const authForm = document.querySelector('#auth-form');
const telemetryForm = document.querySelector('#telemetry-form');
const accountSession = document.querySelector('#account-session');
const accountEmail = document.querySelector('#account-email');
const status = document.querySelector('#account-status');
let cloudPromise;

function getCloud() {
  cloudPromise ??= import('./cloud.js').then(cloud => {
    cloud.watchSession(user => {
      const signedIn = Boolean(user && !user.isAnonymous);
      authForm.hidden = signedIn;
      accountSession.hidden = !signedIn;
      accountEmail.textContent = signedIn ? 'Sessão de teste: ' + user.email : '';
    });
    return cloud;
  }).catch(error => {
    cloudPromise = undefined;
    throw error;
  });
  return cloudPromise;
}

async function runCloudAction(form, action, successMessage) {
  const buttons = [...form.querySelectorAll('button')];
  if (buttons.some(button => button.disabled)) return;
  buttons.forEach(button => { button.disabled = true; });
  status.textContent = 'Conectando ao Firebase…';
  try {
    const cloud = await getCloud();
    await action(cloud);
    status.textContent = successMessage;
  } catch (error) {
    const messages = {
      'auth/invalid-credential': 'E-mail ou senha de teste inválidos.',
      'auth/email-already-in-use': 'Este e-mail de teste já está cadastrado.',
      'auth/weak-password': 'Escolha uma senha de teste com pelo menos seis caracteres.',
      'auth/unauthenticated': 'Entre novamente antes de gravar um registro.',
    };
    status.textContent = Object.hasOwn(messages, error.code) ? messages[error.code] : 'Não foi possível concluir a operação no Firebase.';
  } finally {
    buttons.forEach(button => { button.disabled = false; });
  }
}

authForm.addEventListener('submit', event => {
  event.preventDefault();
  const email = document.querySelector('#auth-email').value;
  const password = document.querySelector('#auth-password').value;
  const action = event.submitter?.value ?? 'login';
  void runCloudAction(authForm, async cloud => {
    await cloud.authenticate(email, password, action);
    authForm.reset();
  }, 'Sessão de teste iniciada.');
});
telemetryForm.addEventListener('submit', event => {
  event.preventDefault();
  const input = document.querySelector('#telemetry-email');
  void runCloudAction(telemetryForm, async cloud => {
    await cloud.saveTelemetry(input.value);
    telemetryForm.reset();
  }, 'Registro de teste gravado.');
});
document.querySelector('#logout').addEventListener('click', () => {
  void runCloudAction(telemetryForm, cloud => cloud.endSession(), 'Sessão encerrada.');
});
