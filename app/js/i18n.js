// Every text the app displays, in each supported language. No access to the DOM or to storage.
// A message is a string, or a function when it depends on values.

/** @type {Record<string, string>} */
export const LANGUAGES = { fr: 'Français', en: 'English' };
/** @type {Record<string, string>} */
const LOCALES = { fr: 'fr-FR', en: 'en-GB' };

/** @type {Record<string, Record<string, string | ((...values: any[]) => string)>>} */
export const MESSAGES = {
  fr: {
    'app.name': 'Garden & Home',
    'tab.tasks': 'À faire',
    'tab.settings': 'Réglages',
    'tab.about': 'À propos',
    'common.back': 'Retour',

    'tasks.empty': "Aucune tâche pour l'instant. Ajoutez ce que vous avez à faire, une seule fois ou régulièrement.",
    'settings.language': 'Langue',

    'about.intro': (version) => `Version ${version}. Application libre et gratuite pour suivre l'entretien du jardin et de la maison.`,
    'about.license': 'Licence',
    'about.licenseText': "© 2026 garden-home. Distribuée sous licence MIT : vous pouvez l'utiliser, la modifier et la partager en conservant cette mention. Elle est fournie sans aucune garantie.",
    'about.data': 'Vos données',
    'about.dataText': "Elles restent sur cet appareil. L'application ne contient ni publicité ni mesure d'audience.",
    'about.ai': 'Assistance IA',
    'about.aiText': "Le code est écrit en grande partie avec Claude Code et n'a pas fait l'objet d'un audit de sécurité indépendant. L'application elle-même n'utilise pas d'IA.",
    'about.links': 'Liens',
    'about.licenseLink': 'Texte de la licence (en anglais)',
    'about.releasesLink': 'Nouveautés de chaque version (en anglais)',
    'about.sourceLink': 'Code source',
    'about.issuesLink': 'Signaler un problème',

    'common.name': 'Nom',
    'common.save': 'Enregistrer',
    'common.cancel': 'Annuler',
    'common.close': 'Fermer',
    'common.delete': 'Supprimer',
    'area.garden': 'Jardin',
    'area.title': 'Domaines',
    'area.help': "Un domaine regroupe ce que vous entretenez : le jardin, la maison, la piscine, le garage…",
    'area.add': 'Ajouter un domaine',
    'area.edit': 'Modifier le domaine',
    'area.icon': 'Icône',
    'area.delete': 'Supprimer le domaine',
    'area.confirmDelete': (name, items, tasks) => `Supprimer le domaine « ${name} » ?${items || tasks ? ` Ce qu'il contient sera aussi supprimé (éléments : ${items}, tâches : ${tasks}).` : ''}`,
    'icon.garden': 'Jardin',
    'icon.house': 'Maison',
    'icon.pool': 'Piscine',
    'icon.garage': 'Garage',
    'icon.tools': 'Outils',
    'icon.vehicle': 'Véhicule',
    'icon.animal': 'Animal',
    'icon.other': 'Autre',
    'error.nameRequired': 'Le nom est obligatoire.',
    'error.areaExists': 'Un domaine porte déjà ce nom.',
    'error.lastArea': 'Il faut garder au moins un domaine.',
    'error.notFound': "Cet élément n'existe plus.",
    'error.invalidData': "Ce fichier n'est pas une sauvegarde valide.",
    'error.newerData': "Ces données viennent d'une version plus récente. Mettez l'application à jour : rien n'est modifié d'ici là.",
    'error.unreadableData': "Les données enregistrées sont illisibles. Une copie a été gardée sur cet appareil, et l'application repart de zéro.",

    'common.edit': 'Modifier',
    'common.notes': 'Notes',
    'tab.items': 'Éléments',
    'area.all': 'Tout',
    'area.filter': 'Domaine affiché',
    'item.add': 'Ajouter un élément',
    'item.edit': "Modifier l'élément",
    'item.example': 'Haie, rosier, tondeuse…',
    'item.area': 'Domaine',
    'item.place': 'Emplacement',
    'item.search': 'Rechercher un élément',
    'item.empty': "Aucun élément. Ajoutez ce que vous entretenez : une plante, un outil, un équipement…",
    'item.none': 'Aucun élément trouvé.',
    'item.confirmDelete': (name, tasks) => `Supprimer « ${name} » ?${tasks ? ` Ses tâches seront aussi supprimées (${tasks}).` : ''}`,
    'error.areaRequired': "Choisissez un domaine.",

    'common.undo': 'Annuler',
    'task.add': 'Ajouter une tâche',
    'task.edit': 'Modifier la tâche',
    'task.example': 'Tondre, tailler, nettoyer…',
    'task.about': 'Concerne',
    'task.repeat': 'Répétition',
    'task.once': 'Une seule fois',
    'task.interval': 'Tous les',
    'task.due': 'À faire le',
    'task.dueOptional': 'À faire le (facultatif)',
    'task.done': "C'est fait",
    'task.markDone': (name) => `Marquer comme fait : ${name}`,
    'task.marked': (name) => `« ${name} » : c'est fait.`,
    'task.postpone': 'Reporter',
    'task.newDate': 'Nouvelle date',
    'task.confirmDelete': (name) => `Supprimer la tâche « ${name} » ?`,
    'task.every.day': (n) => (n > 1 ? `Tous les ${n} jours` : 'Tous les jours'),
    'task.every.week': (n) => (n > 1 ? `Toutes les ${n} semaines` : 'Toutes les semaines'),
    'task.every.month': (n) => (n > 1 ? `Tous les ${n} mois` : 'Tous les mois'),
    'task.every.year': (n) => (n > 1 ? `Tous les ${n} ans` : 'Tous les ans'),
    'unit.day': 'En jours',
    'unit.week': 'En semaines',
    'unit.month': 'En mois',
    'unit.year': 'En années',
    'plan.late': 'En retard',
    'plan.now': 'À faire maintenant',
    'plan.coming': 'À venir',
    'plan.later': (n) => `Plus tard (${n})`,
    'plan.free': 'Rien à faire pour le moment.',
    'item.tasks': 'Tâches',
    'error.dateInvalid': "Cette date n'est pas valide.",
    'error.repeatInvalid': 'La répétition doit être un nombre entier, de 1 à 999.',

    'tab.journal': 'Journal',
    'journal.empty': "Rien pour l'instant. Ce que vous faites s'inscrit ici.",
    'journal.none': 'Rien dans ce domaine.',
    'journal.date': 'Fait le',
    'journal.comment': 'Commentaire',
    'journal.add': "Ajouter ce qui a été fait",
    'journal.edit': 'Modifier',
    'journal.confirmUndo': (name) => `Retirer « ${name} » du journal ? La tâche redeviendra comme si cette fois n'avait pas eu lieu.`,
    'journal.confirmDelete': (name) => `Retirer « ${name} » du journal ?`,
    'item.past': 'Déjà fait',
    'error.dateFuture': 'Cette date est dans le futur.',

    'unit.season': 'À une saison',
    'task.from': 'De',
    'task.to': 'À',
    'task.season': (from, to) => (from === to ? `Chaque année, en ${from}` : `Chaque année, ${/^[ao]/.test(from) ? "d'" : 'de '}${from} à ${to}`),
    'plan.from': (day) => `à partir du ${day}`,
    'plan.until': (day) => `jusqu'au ${day}`,

    'error.unexpected': (detail) => `Erreur inattendue : ${detail}`,
    'error.storageFull': "L'espace réservé à l'application sur cet appareil est plein : rien n'a été enregistré. Libérez de la place, puis rouvrez l'application.",
  },
  en: {
    'app.name': 'Garden & Home',
    'tab.tasks': 'To do',
    'tab.settings': 'Settings',
    'tab.about': 'About',
    'common.back': 'Back',

    'tasks.empty': 'No tasks yet. Add what you have to do, once or regularly.',
    'settings.language': 'Language',

    'about.intro': (version) => `Version ${version}. A free and open-source app to look after a garden and a home.`,
    'about.license': 'License',
    'about.licenseText': '© 2026 garden-home. Released under the MIT license: you may use, modify and share it as long as you keep this notice. It comes without any warranty.',
    'about.data': 'Your data',
    'about.dataText': 'It stays on this device. The app contains no advertising and no analytics.',
    'about.ai': 'AI assistance',
    'about.aiText': 'The code is largely written with Claude Code and has not been through an independent security audit. The app itself does not use AI.',
    'about.links': 'Links',
    'about.licenseLink': 'License text',
    'about.releasesLink': "What's new in each version",
    'about.sourceLink': 'Source code',
    'about.issuesLink': 'Report a problem',

    'common.name': 'Name',
    'common.save': 'Save',
    'common.cancel': 'Cancel',
    'common.close': 'Close',
    'common.delete': 'Delete',
    'area.garden': 'Garden',
    'area.title': 'Areas',
    'area.help': 'An area groups what you look after: the garden, the house, the pool, the garage…',
    'area.add': 'Add an area',
    'area.edit': 'Edit the area',
    'area.icon': 'Icon',
    'area.delete': 'Delete the area',
    'area.confirmDelete': (name, items, tasks) => `Delete the area “${name}”?${items || tasks ? ` What it holds will also be deleted (items: ${items}, tasks: ${tasks}).` : ''}`,
    'icon.garden': 'Garden',
    'icon.house': 'House',
    'icon.pool': 'Pool',
    'icon.garage': 'Garage',
    'icon.tools': 'Tools',
    'icon.vehicle': 'Vehicle',
    'icon.animal': 'Animal',
    'icon.other': 'Other',
    'error.nameRequired': 'The name is required.',
    'error.areaExists': 'An area already has this name.',
    'error.lastArea': 'At least one area must remain.',
    'error.notFound': 'This no longer exists.',
    'error.invalidData': 'This file is not a valid backup.',
    'error.newerData': 'This data comes from a newer version. Update the app: nothing is changed until then.',
    'error.unreadableData': 'The saved data cannot be read. A copy has been kept on this device, and the app starts afresh.',

    'common.edit': 'Edit',
    'common.notes': 'Notes',
    'tab.items': 'Items',
    'area.all': 'All',
    'area.filter': 'Area shown',
    'item.add': 'Add an item',
    'item.edit': 'Edit the item',
    'item.example': 'Hedge, rose bush, mower…',
    'item.area': 'Area',
    'item.place': 'Place',
    'item.search': 'Search for an item',
    'item.empty': 'No items yet. Add what you look after: a plant, a tool, a piece of equipment…',
    'item.none': 'No item found.',
    'item.confirmDelete': (name, tasks) => `Delete “${name}”?${tasks ? ` Its tasks will also be deleted (${tasks}).` : ''}`,
    'error.areaRequired': 'Choose an area.',

    'common.undo': 'Undo',
    'task.add': 'Add a task',
    'task.edit': 'Edit the task',
    'task.example': 'Mow, prune, clean…',
    'task.about': 'About',
    'task.repeat': 'Repetition',
    'task.once': 'Only once',
    'task.interval': 'Every',
    'task.due': 'To do on',
    'task.dueOptional': 'To do on (optional)',
    'task.done': 'Done',
    'task.markDone': (name) => `Mark as done: ${name}`,
    'task.marked': (name) => `“${name}” is done.`,
    'task.postpone': 'Put off',
    'task.newDate': 'New date',
    'task.confirmDelete': (name) => `Delete the task “${name}”?`,
    'task.every.day': (n) => (n > 1 ? `Every ${n} days` : 'Every day'),
    'task.every.week': (n) => (n > 1 ? `Every ${n} weeks` : 'Every week'),
    'task.every.month': (n) => (n > 1 ? `Every ${n} months` : 'Every month'),
    'task.every.year': (n) => (n > 1 ? `Every ${n} years` : 'Every year'),
    'unit.day': 'In days',
    'unit.week': 'In weeks',
    'unit.month': 'In months',
    'unit.year': 'In years',
    'plan.late': 'Late',
    'plan.now': 'To do now',
    'plan.coming': 'Coming',
    'plan.later': (n) => `Later (${n})`,
    'plan.free': 'Nothing to do for now.',
    'item.tasks': 'Tasks',
    'error.dateInvalid': 'This date is not valid.',
    'error.repeatInvalid': 'The repetition must be a whole number, from 1 to 999.',

    'tab.journal': 'Journal',
    'journal.empty': 'Nothing yet. What you do is written here.',
    'journal.none': 'Nothing in this area.',
    'journal.date': 'Done on',
    'journal.comment': 'Comment',
    'journal.add': 'Add something done',
    'journal.edit': 'Edit',
    'journal.confirmUndo': (name) => `Remove “${name}” from the journal? The task will be as if this time had not happened.`,
    'journal.confirmDelete': (name) => `Remove “${name}” from the journal?`,
    'item.past': 'Already done',
    'error.dateFuture': 'This date is in the future.',

    'unit.season': 'In a season',
    'task.from': 'From',
    'task.to': 'To',
    'task.season': (from, to) => (from === to ? `Every year, in ${from}` : `Every year, from ${from} to ${to}`),
    'plan.from': (day) => `from ${day}`,
    'plan.until': (day) => `until ${day}`,

    'error.unexpected': (detail) => `Unexpected error: ${detail}`,
    'error.storageFull': 'The space reserved for the app on this device is full: nothing was saved. Free some space, then open the app again.',
  },
};

let current = 'fr';

export const language = () => current;
export const locale = () => LOCALES[current];
/** @param {string | null} code */
export const isLanguage = (code) => Object.hasOwn(LANGUAGES, code ?? '');

/** @param {string} code */
export function setLanguage(code) {
  if (isLanguage(code)) current = code;
}

// First supported language among the user's preferences, English otherwise.
/** @param {readonly string[]} preferences */
export function preferredLanguage(preferences) {
  return preferences.map((tag) => tag.toLowerCase().split('-')[0]).find(isLanguage) ?? 'en';
}

/**
 * @param {string} key
 * @param {...unknown} values
 */
export function t(key, ...values) {
  const message = MESSAGES[current][key];
  return typeof message === 'function' ? message(...values) : message ?? key;
}
