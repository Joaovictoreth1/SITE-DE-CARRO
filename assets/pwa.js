export async function registerOffline(doc = document, browser = window) {
  const worker = browser.navigator.serviceWorker;
  if (!worker || !browser.isSecureContext) return;

  let registration;
  try {
    registration = await worker.register(new URL('../sw.js', import.meta.url), { type: 'module' });
  } catch {
    return;
  }

  let notice;
  let reloading = false;
  function showUpdate() {
    if (!registration.waiting || !worker.controller || notice) return;
    notice = doc.createElement('aside');
    notice.className = 'update-notice';
    notice.setAttribute('aria-label', 'Atualização do dossiê');
    const label = doc.createElement('p');
    label.textContent = 'Há uma nova versão do dossiê offline.';
    const button = doc.createElement('button');
    button.type = 'button';
    button.className = 'button';
    button.textContent = 'Atualizar agora';
    button.addEventListener('click', () => {
      if (!registration.waiting) {
        browser.location.reload();
        return;
      }
      reloading = true;
      button.disabled = true;
      registration.waiting.postMessage('activate-update');
    });
    worker.addEventListener('controllerchange', () => {
      if (reloading) browser.location.reload();
      else {
        notice.remove();
        notice = undefined;
      }
    }, { once: true });
    notice.append(label, button);
    doc.body.append(notice);
  }
  function watch() {
    registration.installing?.addEventListener('statechange', showUpdate);
  }
  registration.addEventListener('updatefound', watch);
  watch();
  showUpdate();
}
