// The dialogs about the areas.
import { icon } from './components.js';
import { areaName, attempt, store } from './context.js';
import { button, el } from './dom.js';
import { t } from './i18n.js';
import { deleteArea, saveArea } from './model.js';
import { areas, ICONS, openProblems, searchItems, tasksIn } from './records.js';
import { ask, field, openForm } from './sheets.js';

/** @param {Area | null} area null to add one */
export function openArea(area) {
  const chosen = area?.icon ?? 'house';
  openForm(area ? t('area.edit') : t('area.add'), [
    field(t('common.name'), el('input', { name: 'name', value: area ? areaName(area) : '', required: true, maxLength: 40, autocomplete: 'off' })),
    el('fieldset', {}, el('legend', { textContent: t('area.icon') }), el('div', { className: 'choices' },
      ...ICONS.map((name) => el('label', { className: 'chip', title: t(`icon.${name}`) },
        el('input', { type: 'radio', name: 'icon', value: name, checked: name === chosen, ariaLabel: t(`icon.${name}`) }), icon(name))))),
    area && areas(store.state).length > 1 ? button(t('area.delete'), () => confirmDelete(area), 'danger-text') : null,
  ], ({ name, icon: glyph }) => store.change((home) => { saveArea(home, area?.id ?? null, { name, icon: glyph }); }));
}

/** @param {Area} area */
const confirmDelete = (area) => ask(t('area.confirmDelete', areaName(area), searchItems(store.state, area.id).length, tasksIn(store.state, area.id).length, openProblems(store.state, { areaId: area.id }).length), t('common.delete'), () => attempt((home) => deleteArea(home, area.id)));
