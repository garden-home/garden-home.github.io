// Usual tasks, for each kind of area, given by its icon. Their names are in i18n.js, as "template.<id>", and their sources in
// docs/templates.md. To add some for the house or the pool, add a list under its icon.

/** @type {Record<string, Template[]>} */
export const TEMPLATES = {
  garden: [
    { id: 'mow', repeat: { every: 2, unit: 'week' } },
    { id: 'weed', repeat: { every: 2, unit: 'week' } },
    { id: 'scarify', season: { from: 3, to: 4 } },
    { id: 'hedge', season: { from: 9, to: 11 } },
    { id: 'roses', season: { from: 2, to: 3 } },
    { id: 'fruit', season: { from: 12, to: 2 } },
    { id: 'hydrangeas', season: { from: 3, to: 4 } },
    { id: 'lavender', season: { from: 8, to: 9 } },
    { id: 'perennials', season: { from: 9, to: 10 } },
    { id: 'bulbs', season: { from: 9, to: 11 } },
    { id: 'mulch', season: { from: 5, to: 6 } },
    { id: 'watering', season: { from: 4, to: 5 } },
    { id: 'leaves', season: { from: 10, to: 12 } },
    { id: 'frost', season: { from: 11, to: 11 } },
    { id: 'tap', season: { from: 11, to: 11 } },
    { id: 'mower', season: { from: 12, to: 2 } },
    { id: 'tools', season: { from: 12, to: 2 } },
  ],
};
