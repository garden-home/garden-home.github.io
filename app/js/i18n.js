// Every text the app displays, in each supported language. No access to the DOM or to storage.
// A message is a string, or a function when it depends on values.

/** @type {Record<string, string>} */
export const LANGUAGES = { fr: 'Français', en: 'English' };

/** @type {Record<string, Record<string, string | ((...values: any[]) => string)>>} */
export const MESSAGES = {
  fr: {
    'app.name': 'Garden & Home',
    'tab.tasks': 'À faire',
    'tab.settings': 'Réglages',
    'tab.about': 'À propos',
    'common.back': 'Retour',

    'tasks.empty': "Aucune tâche pour l'instant.",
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

    'error.unexpected': (detail) => `Erreur inattendue : ${detail}`,
    'error.storageFull': "L'espace réservé à l'application sur cet appareil est plein : rien n'a été enregistré. Libérez de la place, puis rouvrez l'application.",
  },
  en: {
    'app.name': 'Garden & Home',
    'tab.tasks': 'To do',
    'tab.settings': 'Settings',
    'tab.about': 'About',
    'common.back': 'Back',

    'tasks.empty': 'No tasks yet.',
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

    'error.unexpected': (detail) => `Unexpected error: ${detail}`,
    'error.storageFull': 'The space reserved for the app on this device is full: nothing was saved. Free some space, then open the app again.',
  },
};

let current = 'fr';

export const language = () => current;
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
