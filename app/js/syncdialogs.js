// The dialog that sets up synchronization.
import { errorText, syncer, ui } from './context.js';
import { el, toast } from './dom.js';
import { t } from './i18n.js';
import { field, openForm } from './sheets.js';

export function openSyncForm() {
  const repo = el('input', { name: 'repo', value: syncer.config?.repo ?? '', placeholder: t('sync.repoPlaceholder'), required: true, autocapitalize: 'none', autocomplete: 'off', spellcheck: false });
  const token = el('input', { name: 'token', type: 'password', required: true, autocomplete: 'off' });
  openForm(t('sync.title'), [
    el('p', { className: 'help', textContent: t('sync.intro') }),
    field(t('sync.repo'), repo),
    field(t('sync.token'), token),
    el('p', { className: 'help', textContent: t('sync.tokenHelp') }),
  ], (values) => {
    // A wrong name, or settings that cannot be saved, are told in the form. What GitHub refuses comes later.
    syncer.configure({ repo: values.repo.trim(), token: values.token.trim() }).then(() => { if (syncer.error) toast(errorText(syncer.error)); });
    ui.refresh();
  });
}
