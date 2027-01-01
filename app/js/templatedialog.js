// The choice of usual tasks, added in one go.
import { areaName, formatRepeat, me, store } from './context.js';
import { localDay } from './days.js';
import { el } from './dom.js';
import { t } from './i18n.js';
import { addTasks } from './model.js';
import { areas, tasksIn } from './records.js';
import { field, openForm } from './sheets.js';
import { proposed } from './subject.js';
import { TEMPLATES } from './templates.js';
import { fold } from './text.js';

// The areas that have usual tasks.
export const areasWithTemplates = () => areas(store.state).filter((area) => TEMPLATES[area.icon]);

/** @returns {string[]} the names of the usual tasks of the areas */
export const templateNames = () => [...new Set(areasWithTemplates().flatMap((area) => TEMPLATES[area.icon].map(({ id }) => t(`template.${id}`))))];

export function openTemplates() {
  const all = areasWithTemplates();
  const { areaId } = proposed();
  const area = el('select', { name: 'areaId', onchange: () => fill() }, ...all.map((one) => el('option', { value: one.id, textContent: areaName(one), selected: one.id === areaId })));
  const list = el('div', { className: 'group' });
  const templates = () => TEMPLATES[all.find(({ id }) => id === area.value)?.icon ?? ''];
  // A task that the area already has is not proposed twice.
  const fill = () => {
    const known = new Set(tasksIn(store.state, area.value).map((task) => fold(task.name)));
    list.replaceChildren(...templates().map(({ id, repeat = null, season = null, months }) => {
      const name = t(`template.${id}`);
      const has = known.has(fold(name));
      return el('label', { className: 'row' }, el('input', { type: 'checkbox', name: id, checked: has, disabled: has }),
        el('span', { className: 'text' }, el('span', { className: 'name', textContent: name }), el('small', { textContent: has ? t('template.known') : formatRepeat({ repeat, season, months }) })));
    }));
  };
  fill();
  openForm(t('template.title'), [
    el('p', { className: 'help', textContent: t('template.help') }),
    all.length > 1 ? field(t('item.area'), area) : el('input', { type: 'hidden', name: 'areaId', value: area.value }),
    list,
  ], (values) => store.change((home) => {
    const chosen = templates().filter(({ id }) => values[id]);
    addTasks(home, values.areaId, chosen.map(({ id, repeat = null, season = null, months }) => ({ name: t(`template.${id}`), repeat, season, months, forId: me()?.id })), localDay());
  }));
}
