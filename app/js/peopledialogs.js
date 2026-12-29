// The people: their list, in the settings, and the dialog about each of them.
import { group, row } from './components.js';
import { attempt, me, setMe, store, ui } from './context.js';
import { button, el } from './dom.js';
import { t } from './i18n.js';
import { deletePerson, peopleOf, savePerson } from './people.js';
import { ask, field, openForm } from './sheets.js';

export function renderPeople() {
  const all = peopleOf(store.state);
  const lines = (/** @type {boolean} */ outside) => all.filter((person) => Boolean(person.outside) === outside)
    .map((person) => row(outside ? 'tools' : 'person', person.name, () => openPerson(person), outside ? person.trade : person.id === me()?.id ? t('person.isMe') : ''));
  const [household, others] = [lines(false), lines(true)];
  return [
    el('p', { className: 'help', textContent: t('person.help') }),
    ...(household.length ? [group(...household)] : []),
    ...(household.length && !me() ? [el('p', { className: 'help', textContent: t('person.whoAmI') })] : []),
    button(t('person.add'), () => openPerson(null), 'tonal wide'),
    ...(others.length ? [el('h2', { className: 'section', textContent: t('person.outside') }), group(...others)] : []),
    button(t('person.addOutside'), () => openPerson(null, true), 'quiet wide'),
  ];
}

/** @type {(person: Person | null, outside?: boolean) => void} null to add one */
function openPerson(person, outside = Boolean(person?.outside)) {
  const mine = person ? person.id === me()?.id : !me() && !peopleOf(store.state).some((other) => !other.outside);
  let id = person?.id ?? '';
  openForm(person ? t('person.edit') : outside ? t('person.addOutside') : t('person.add'), [
    field(t('common.name'), el('input', { name: 'name', value: person?.name ?? '', required: true, maxLength: 40, autocomplete: 'off' })),
    outside
      ? field(t('person.trade'), el('input', { name: 'trade', value: person?.trade ?? '', placeholder: t('person.tradeExample'), maxLength: 40, autocomplete: 'off' }))
      : el('label', { className: 'row holds' }, el('input', { type: 'checkbox', name: 'me', checked: mine }), el('span', { className: 'text' }, el('span', { className: 'name', textContent: t('person.me') }), el('small', { textContent: t('person.meHelp') }))),
    person && button(t('person.delete'), () => ask(t('person.confirmDelete', person.name), t('common.delete'), () => attempt((home) => deletePerson(home, person.id))), 'danger-text'),
  ], (values) => {
    let saved = '';
    store.change((home) => { saved = savePerson(home, id || null, { name: values.name, outside, trade: values.trade }); });
    id = saved; // kept if what follows fails: saving again must not add another one
    if (!outside && Boolean(values.me) !== (me()?.id === id)) setMe(values.me ? id : null);
    ui.refresh();
  });
}
