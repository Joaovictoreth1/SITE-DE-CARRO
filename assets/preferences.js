export const storageKey = 'motornews.leitura.v1';

export function parsePreferences(raw) {
  let values;
  try {
    values = JSON.parse(raw);
  } catch {
    values = null;
  }
  return {
    large: values?.large === true,
    contrast: values?.contrast === true,
    motion: values?.motion === true,
  };
}

export function setupPreferences(doc = document, browser = window) {
  const form = doc.querySelector('[data-preferences]');
  const root = doc.documentElement;
  const status = doc.querySelector('[data-preferences-status]');
  let current;

  function render(values) {
    current = values;
    if (current.large) root.dataset.size = 'large';
    else delete root.dataset.size;
    if (current.contrast) root.dataset.contrast = 'more';
    else delete root.dataset.contrast;
    if (current.motion) root.dataset.motion = 'reduce';
    else delete root.dataset.motion;
    doc.dispatchEvent(new browser.Event('readingpreferences'));
    if (form) {
      form.elements.namedItem('size').value = current.large ? 'large' : 'normal';
      form.elements.namedItem('contrast').checked = current.contrast;
      form.elements.namedItem('motion').checked = current.motion;
    }
  }

  function save(values) {
    render(values);
    try {
      browser.localStorage.setItem(storageKey, JSON.stringify(values));
      status.textContent = 'Preferências atualizadas neste navegador.';
    } catch {
      status.textContent = 'Armazenamento indisponível. Ajustes válidos nesta página.';
    }
  }

  let saved;
  try {
    saved = browser.localStorage.getItem(storageKey);
  } catch {
    saved = null;
  }
  render(parsePreferences(saved));
  browser.addEventListener('storage', event => {
    if (event.key === storageKey || event.key === null) render(parsePreferences(event.newValue));
  });
  if (!form) return;
  function readForm() {
    save({
      large: form.elements.namedItem('size').value === 'large',
      contrast: form.elements.namedItem('contrast').checked,
      motion: form.elements.namedItem('motion').checked,
    });
  }
  form.addEventListener('change', readForm);
  form.addEventListener('submit', event => {
    event.preventDefault();
    readForm();
  });
  form.addEventListener('reset', event => {
    event.preventDefault();
    save(parsePreferences(null));
    form.elements.namedItem('size').focus();
  });
  form.hidden = false;
}
