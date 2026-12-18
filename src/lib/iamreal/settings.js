import { element } from './dom.js';
import { markerKeys, watchSettings } from './watchSetting.js';
import style from './settings.css';

export function shortDate(timestamp) {
  const date = new Date(timestamp);
  return [date.getMonth() + 1, date.getDate()].map(n => String(n).padStart(2, '0')).join('-');
}

function askBeforeEnabling(t, cancelText, details) {
  const dialog = element('dialog');
  dialog.id = 'iamrealNotice';
  const heading = element('h2', t('toggle'));
  heading.id = 'iamrealHeading';
  dialog.setAttribute('aria-labelledby', heading.id);
  const actions = element('footer');
  const cancel = element('button', cancelText);
  cancel.id = 'iamrealCancel';
  const confirm = element('button', t('enable'));
  confirm.id = 'iamrealConfirm';
  if (details) actions.append(details);
  cancel.autofocus = true;
  actions.append(cancel, confirm);
  dialog.append(heading, element('p', t('notice')), actions);
  document.body.append(dialog);
  return new Promise(resolve => {
    function finish(accepted) {
      dialog.close();
      dialog.remove();
      resolve(accepted);
    }
    cancel.addEventListener('click', () => finish(false));
    confirm.addEventListener('click', () => finish(true));
    dialog.addEventListener('cancel', () => finish(false));
    dialog.showModal();
  });
}

export function bindProofToggle({ storage, i18n }, t, toggle, output, setEnabled, details) {
  document.head.append(element('style', style));
  toggle.addEventListener('change', async () => {
    const enabled = toggle.checked;
    toggle.disabled = true;
    try {
      if (enabled) {
        toggle.checked = false;
        const { iamrealConfirmed } = await storage.local.get('iamrealConfirmed');
        if (!iamrealConfirmed) {
          if (!await askBeforeEnabling(t, i18n.getMessage('cancel'), details)) return;
          await storage.local.set({ iamrealConfirmed: true });
        }
      }
      await setEnabled(enabled);
    } catch {
      toggle.checked = !enabled;
      output.textContent = t('saveError');
    } finally {
      toggle.disabled = false;
    }
  });
}

export function addProofSettings({ storage, i18n }, t, setEnabled, details) {
  const grid = document.querySelector('.stats');
  grid.classList.add('proof-settings');
  const template = grid.querySelector('#autoQueryToggle').closest('.stat-card');
  function addToggle(id, key) {
    const card = template.cloneNode(true);
    const label = card.querySelector('.stat-label');
    label.removeAttribute('data-i18n');
    label.textContent = t(key);
    const input = card.querySelector('input');
    input.id = id;
    input.setAttribute('aria-label', label.textContent);
    input.checked = false;
    input.disabled = true;
    grid.append(card);
    return input;
  }

  grid.append(element('hr'));
  const toggle = addToggle('iamrealToggle', 'toggle');
  const output = element('output', '', 'stat-sublabel');
  output.id = 'iamrealStatus';
  toggle.setAttribute('aria-describedby', output.id);
  toggle.closest('.stat-card').append(output);

  bindProofToggle({ storage, i18n }, t, toggle, output, setEnabled, details);

  const markers = {
    iamrealMarkChanges: addToggle('iamrealMarkChanges', 'markChanges'),
    iamrealMarkAge: addToggle('iamrealMarkAge', 'markAge'),
  };
  for (const [key, input] of Object.entries(markers)) {
    const error = element('output', '', 'stat-sublabel');
    input.closest('.stat-card').append(error);
    input.addEventListener('change', async () => {
      const checked = input.checked;
      input.disabled = true;
      error.textContent = '';
      try {
        await storage.local.set({ [key]: checked });
      } catch {
        const saved = await storage.local.get(key).catch(() => null);
        input.checked = saved ? saved[key] !== false : !checked;
        error.textContent = t('saveError');
      } finally {
        input.disabled = false;
      }
    });
  }
  watchSettings(storage, markerKeys, values => {
    for (const [key, input] of Object.entries(markers)) {
      input.checked = values[key] !== false;
      input.disabled = false;
    }
  });
  return { toggle, output };
}
