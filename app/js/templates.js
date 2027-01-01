// Usual tasks, for each kind of area, given by its icon. Their names are in i18n.js, as "template.<id>", and their sources in
// docs/templates.md. Those of a plant or an appliance are in guide.js.
// To add some for the house or the pool, add a list under its icon.

/** @type {Record<string, Template[]>} */
export const TEMPLATES = {
  garden: [
    { id: 'mow', repeat: { every: 2, unit: 'week' }, months: { from: 3, to: 10 } },
    { id: 'weed', repeat: { every: 2, unit: 'week' }, months: { from: 3, to: 8 } },
    { id: 'scarify', season: { from: 3, to: 4 } },
    { id: 'perennials', season: { from: 9, to: 10 } },
    { id: 'bulbs', season: { from: 9, to: 11 } },
    { id: 'mulch', season: { from: 2, to: 3 } },
    { id: 'watering', season: { from: 4, to: 5 } },
    { id: 'leaves', season: { from: 10, to: 12 } },
    { id: 'frost', season: { from: 11, to: 11 } },
    { id: 'tap', season: { from: 11, to: 11 } },
    { id: 'tools', season: { from: 12, to: 2 } },
  ],
};
