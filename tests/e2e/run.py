#!/usr/bin/env python3
"""End-to-end tests in real browsers. Needs Python 3 and the browsers, nothing else.

  run.py                 runs in every installed browser, and says which ones are missing
  run.py chrome safari   runs in these browsers: a missing one is a failure

No external network access.
"""
import json
import os
import re
import shutil
import sys
import tempfile
import threading
import time
import traceback
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from browsers import BROWSERS, DamagedCommand
from servers import FakeGitHub, FakeWeather, static

ROOT = Path(__file__).resolve().parents[2]
VERSION = json.loads((ROOT / 'package.json').read_text())['version']
HELPERS = """
const add = (name) => { document.querySelector('[data-key=tool-add]').click(); document.querySelector(`[data-key=add-${name}]`).click(); };
const $ = (s) => document.querySelector(s);
const press = (text, root = 'dialog') => [...document.querySelectorAll(root + ' button')].find((b) => (b.querySelector('.name') ?? b).textContent === text).click();
const fill = (name, value) => { const f = $('dialog form').elements[name]; f.value = value; f.dispatchEvent?.(new Event('change', { bubbles: true })); };
const names = () => [...document.querySelectorAll('main .name')].map((n) => n.textContent);
const tab = (view) => {
  $(`nav [data-view=${view === 'items' ? 'plan' : view}]`).click();
  if (view === 'items') $('[data-key=view-items]')?.click();
  if (view === 'plan' && document.body.dataset.view === 'items') $('[data-key=view-flat]')?.click();
};
const filterBy = (fields) => { $('[data-key=filter]').click(); for (const [name, value] of Object.entries(fields)) { const f = $(`dialog [name=${name}]`); if (f.type === 'checkbox') f.checked = value; else f.value = [...f.options].find((o) => o.textContent === value).value; } press('Appliquer'); };
const turn = () => $('.views [aria-pressed=false]:not([data-key=view-items])').click(); // from 2D to 3D, and back
"""


def equal(actual, expected):
    if actual != expected:
        raise AssertionError(f'{actual!r} != {expected!r}')


class Page:
    """The app in a browser, with the helpers above available to scripts."""

    def __init__(self, browser):
        self.browser = browser

    def open(self, url):
        self.browser.open(url)
        # Safari can answer before the scripts of the page have run.
        self.browser.wait("document.readyState === 'complete' && document.querySelector('#title')?.textContent", 'the app to start')

    def js(self, script):
        return self.browser.js(HELPERS + script)


def unit_tests(browser):
    site = static(ROOT)
    try:
        browser.open(f'http://localhost:{site.port}/tests/')
        browser.wait("document.querySelector('#results').textContent.includes('failed')", 'the unit tests', 120)
        report = browser.js("return document.querySelector('#results').textContent")
        print(report)
        if not report.endswith(', 0 failed'):
            raise AssertionError('unit tests failed')
    finally:
        site.close()


def everyday_use(browser):
    # In a folder, as GitHub Pages can publish it: no address of the app may start from the root of the site.
    with tempfile.TemporaryDirectory(prefix='garden-home-e2e-app-') as folder:
        shutil.copytree(ROOT / 'app', Path(folder) / 'garden-home')
        site = static(folder)
        page, url = Page(browser), f'http://localhost:{site.port}/garden-home/'
        title = "$('#title').textContent"
        try:
            page.open(url)
            equal(page.js(f"return [{title}, $('main').textContent, document.title]"), ['À faire', "Aucune tâche pour l'instant. Ajoutez ce que vous avez à faire, une seule fois ou régulièrement.Choisir parmi les tâches courantesSignaler un problème", 'Garden & Home'])

            # The "back" gesture leaves a screen inside the settings, not the app.
            page.js("tab('settings'); $('main [data-view=about]').click()")
            equal(page.js(f"return [{title}, $('#back').hidden, $('nav [aria-current]').dataset.view]"), ['À propos', False, 'settings'])
            page.js('history.back()')
            browser.wait("document.querySelector('#title').textContent === 'Réglages'", 'the settings')
            page.js("$('main [data-view=about]').click(); tab('tasks')")
            browser.wait("history.state.view === 'tasks'", 'the entry of the history to be removed')
            equal(page.js(f'return {title}'), 'À faire')

            # The language is kept on the device.
            page.js("tab('settings'); const s = $('main select'); s.value = 'en'; s.dispatchEvent(new Event('change'))")
            equal(page.js(f"return [{title}, document.documentElement.lang, document.activeElement.value]"), ['Settings', 'en', 'en'])
            page.open(url)
            equal(page.js(f'return {title}'), 'To do')

            browser.wait('navigator.serviceWorker.controller', 'the service worker')
            site.close()
            site = None
            page.open(url)
            equal(page.js(f'return {title}'), 'To do')
        finally:
            if site:
                site.close()


def areas(browser):
    site = static(ROOT / 'app')
    page, url = Page(browser), f'http://localhost:{site.port}/'
    try:
        page.open(url)
        page.js("tab('settings'); $('main [data-view=areas]').click()")
        equal(page.js('return names()'), ['Jardin'])
        page.js("press('Ajouter un domaine', 'main'); fill('name', 'Piscine <b>'); fill('icon', 'pool'); press('Enregistrer')")
        equal(page.js("return [names(), $('dialog').open, document.querySelectorAll('main b').length]"), [['Jardin', 'Piscine <b>'], False, 0])

        # What is refused is explained, and what was typed stays.
        page.js("press('Ajouter un domaine', 'main'); fill('name', 'piscine <B>'); press('Enregistrer')")
        equal(page.js("return [$('dialog').open, $('dialog #toast').textContent, $('dialog [name=name]').value]"), [True, 'Un domaine porte déjà ce nom.', 'piscine <B>'])
        page.js("press('Annuler')")

        page.open(url)
        page.js("tab('settings'); $('main [data-view=areas]').click(); press('Jardin', 'main'); press('Supprimer le domaine')")
        equal(page.js("const text = $('dialog .message').textContent; press('Supprimer'); return [text, names()]"), ['Supprimer le domaine «\u00a0Jardin\u00a0» ?', ['Piscine <b>']])
        page.js("press('Piscine <b>', 'main')")
        equal(page.js("return $('dialog').textContent.includes('Supprimer')"), False)  # the last one stays
    finally:
        site.close()


def items(browser):
    site = static(ROOT / 'app')
    page, url = Page(browser), f'http://localhost:{site.port}/'
    try:
        page.open(url)
        page.js("tab('items'); $('#add').click(); fill('name', 'Haie'); press('Enregistrer')")
        # The place of an older version is neither shown nor found, and goes away with the next change.
        page.js("const home = JSON.parse(localStorage['garden-home']); home.items[0].place = 'Côté ouest'; localStorage['garden-home'] = JSON.stringify(home); dispatchEvent(new StorageEvent('storage', { key: 'garden-home' })); press('Haie', 'main')")
        equal(page.js("const shown = $('dialog').textContent.includes('ouest'); press('Modifier'); const asked = Boolean($('dialog [name=place]')); fill('notes', 'Côté nord'); press('Enregistrer'); return [shown, asked, JSON.parse(localStorage['garden-home']).items[0].place]"), [False, False, ''])
        equal(page.js("return [names(), $('[data-key^=filter-]')]"), [['Haie'], None])
        page.js("tab('settings'); $('main [data-view=areas]').click(); press('Ajouter un domaine', 'main'); fill('name', 'Piscine'); press('Enregistrer')")
        page.js("tab('items'); filterBy({ area: 'Piscine' }); $('#add').click()")
        # The area shown is proposed.
        equal(page.js("return $('dialog').querySelector('select').selectedOptions[0].textContent"), 'Piscine')
        page.js("fill('name', 'Pompe'); press('Enregistrer')")
        equal(page.js("const one = names(); $('[data-key=filter-area]').click(); return [one, names()]"), [['Pompe'], ['Haie', 'Pompe']])

        # Typing in the search keeps the focus.
        page.js("$('main .search').focus()")
        browser.type('main .search', 'nord')
        equal(page.js("return [names(), document.activeElement.value]"), [['Haie'], 'nord'])
        page.js("press('Haie', 'main')")
        equal(page.js("return $('dialog').textContent.includes('Côté nord')"), True)
        page.js("press('Modifier'); fill('notes', 'Sud'); press('Enregistrer')")
        equal(page.js("return $('main .empty').textContent"), 'Aucun élément trouvé.')

        # Deleting an area says what goes with it. The area shown is then forgotten.
        page.js("tab('settings'); $('main [data-view=areas]').click(); press('Piscine', 'main'); press('Supprimer le domaine')")
        equal(page.js("const text = $('dialog .message').textContent; press('Supprimer'); return text"), "Supprimer le domaine «\u00a0Piscine\u00a0» ? Ce qu'il contient sera aussi supprimé (éléments : 1, tâches : 0).")
        page.open(url)
        page.js("tab('items'); press('Haie', 'main'); press('Supprimer'); press('Supprimer')")
        equal(page.js("return $('main .empty').textContent.startsWith('Aucun élément.')"), True)
    finally:
        site.close()


def item_list(browser):
    """The items as a list, in the tab of the plan: without a plan, then beside it, by area, room and group."""
    site = static(ROOT / 'app')
    page, url = Page(browser), f'http://localhost:{site.port}/'
    tools = "const lines = () => [...document.querySelectorAll('main .section, main .group .row')].map((x) => (x.matches('.section') ? `# ${x.textContent}` : [x.querySelector('.name').textContent, x.querySelector('small')?.textContent ?? '', x.matches('.inside')])); const fold = (name) => [...document.querySelectorAll('main .holder')].find((h) => h.querySelector('.name').textContent === name).querySelector('.fold'); "
    act = lambda script: page.js(tools + script)  # noqa: E731
    try:
        page.open(url)
        # Without a plan, the tab shows the list, and what starts the plan. Nothing to choose yet.
        act("tab('plan')")
        equal(act("return [document.querySelectorAll('nav button').length, $('nav [aria-current]').dataset.view, $('.views'), $('#add').hidden, [...document.querySelectorAll('main button')].map((b) => b.textContent)]"),
              [5, 'plan', None, False, ['Regrouper des éléments', 'Ajouter un local', 'Commencer le plan', 'Importer un plan']])
        act("$('#add').click(); fill('name', 'Haie'); press('Enregistrer')")
        page.js("""const home = JSON.parse(localStorage['garden-home']); const updatedAt = '2026-12-01T10:00:00.000Z';
          home.areas.push({ id: 'a2', name: 'Maison', icon: 'house', updatedAt });
          const put = (id, name, more = {}) => home.items.push({ id, areaId: 'garden', name, place: '', notes: '', updatedAt, ...more });
          put('shed', 'Cabanon', { holds: true }); put('mower', 'Tondeuse', { insideId: 'shed', heldIn: 'garden' }); put('roses', 'Rosiers', { gathers: true });
          put('r1', 'Rose blanche', { groupId: 'roses', heldIn: 'garden' }); put('bed', 'Lit', { areaId: 'a2' });
          localStorage['garden-home'] = JSON.stringify(home); dispatchEvent(new StorageEvent('storage', { key: 'garden-home' }))""")
        everything = ['# Jardin', ['Cabanon', '', False], ['Tondeuse', '', True], ['Rosiers', '1 élément', False], ['Haie', '', False], '# Maison', ['Lit', '', False]]
        equal(act("return lines()"), everything)
        # A group opens, a room closes, and both stay so.
        act("fold('Rosiers').focus(); fold('Rosiers').click()")
        equal(act("return [fold('Rosiers').ariaExpanded, document.activeElement === fold('Rosiers'), lines()[4]]"), ['true', True, ['Rose blanche', '', True]])
        act("fold('Rosiers').click(); fold('Cabanon').click(); tab('tasks'); tab('plan')")
        equal(act("return lines().slice(1, 3)"), [['Cabanon', '1 élément', False], ['Rosiers', '1 élément', False]])
        # What is late and the problems are told on each item, and on what is closed for all it contains.
        page.js("""const home = JSON.parse(localStorage['garden-home']); window.before = JSON.stringify(home); const updatedAt = '2026-12-01T10:00:00.000Z';
          const about = (id, itemId, name) => ({ id, areaId: 'garden', itemId, name, notes: '', createdAt: updatedAt, updatedAt });
          for (const [id, itemId] of [['t1', 'mower'], ['t2', 'mower'], ['t3', 'shed'], ['t4', 'bed']]) home.tasks.push({ ...about(id, itemId, id), repeat: null, season: null, due: id === 't4' ? '2099-01-01' : '2026-01-01', dueFrom: null });
          home.problems = [{ ...about('p1', 'mower', 'Lame'), action: 'repair', priority: 'normal', since: '2026-01-01', solved: null }];
          localStorage['garden-home'] = JSON.stringify(home); dispatchEvent(new StorageEvent('storage', { key: 'garden-home' }))""")
        told = "return [...document.querySelectorAll('main .group .row')].map((x) => [x.querySelector('.name').textContent, ...[...x.querySelectorAll('.mark')].map((m) => m.textContent)])"
        equal(act(told), [['Cabanon', '3 en retard', '1 problème'], ['Rosiers'], ['Haie'], ['Lit']])
        act("fold('Cabanon').click()")
        equal(act(told), [['Cabanon', '1 en retard'], ['Tondeuse', '2 en retard', '1 problème'], ['Rosiers'], ['Haie'], ['Lit']])
        act("fold('Cabanon').click(); localStorage['garden-home'] = window.before; dispatchEvent(new StorageEvent('storage', { key: 'garden-home' }))")
        # A search finds what is closed too.
        act("const s = $('main .search'); s.value = 'tond'; s.dispatchEvent(new Event('input'))")
        equal(act("return lines()"), ['# Jardin', ['Tondeuse', 'Cabanon', False]])
        act("const s = $('main .search'); s.value = ''; s.dispatchEvent(new Event('input')); fold('Cabanon').click()")
        # A single area.
        act("filterBy({ area: 'Maison' })")
        equal(act("return lines()"), ['# Maison', ['Lit', '', False]])
        act("$('[data-key=filter-area]').click()")

        # Once the plan is started, leaving the drawing shows it. The list is one touch away, and the tab goes back to the last one shown.
        act("press('Commencer le plan', 'main')")
        browser.wait("document.body.dataset.view === 'draw'", 'the drawing to be shown')
        act("$('#back').click()")
        browser.wait("document.body.dataset.view === 'plan'", 'the plan to be shown')
        equal(act("return [$('.views [aria-pressed=true]').textContent, $('#add').hidden]"), ['2D', True])
        act("$('[data-key=view-items]').click()")
        equal(act("return [$('.views [aria-pressed=true]').textContent, $('#add').hidden, $('nav [aria-current]').dataset.view, lines()]"), ['Liste', False, 'plan', everything])
        act("tab('tasks'); $('nav [data-view=plan]').click()")
        equal(act("return document.body.dataset.view"), 'items')
        # The search follows from one to the other.
        act("const s = $('main .search'); s.value = 'lit'; s.dispatchEvent(new Event('input')); $('[data-key=view-model]').click()")
        equal(act("return [$('main .search').value, $('.views [aria-pressed=true]').textContent, $('.canvas.model') !== null]"), ['lit', '3D', True])
    finally:
        site.close()


def item_page(browser):
    """The page of an item: what can be done at the top, what closes it within reach, and the latest things done."""
    site = static(ROOT / 'app')
    page, url = Page(browser), f'http://localhost:{site.port}/'
    try:
        page.open(url)
        page.js("tab('items'); $('#add').click(); fill('name', 'Tondeuse'); press('Enregistrer')")
        page.js("""const home = JSON.parse(localStorage['garden-home']); const updatedAt = '2099-01-01T00:00:00.000Z'; const [item] = home.items;
          home.items.push({ ...item, id: 'shed', name: 'Cabanon', holds: true, updatedAt }, { ...item, id: 'g', name: 'Outils', gathers: true, updatedAt });
          Object.assign(item, { insideId: 'shed', groupId: 'g', heldIn: 'garden', updatedAt });
          for (let i = 1; i <= 5; i++) home.entries.push({ id: `e${i}`, taskId: null, areaId: 'garden', itemId: item.id, name: `Vidange ${i}`, date: `2026-0${i}-01`, comment: '', createdAt: updatedAt, updatedAt });
          localStorage['garden-home'] = JSON.stringify(home); dispatchEvent(new StorageEvent('storage', { key: 'garden-home' })); $('main .search').value = 'Tondeuse'; $('main .search').dispatchEvent(new Event('input')); press('Tondeuse', 'main')""")
        equal(page.js("return [$('dialog h2').textContent, $('dialog hgroup p').textContent, [...document.querySelectorAll('dialog .tools button')].filter((b) => b.checkVisibility()).map((b) => b.textContent)]"),
              ['Tondeuse', 'Outils · Cabanon · Jardin', ['Ajouter une tâche', 'Signaler un problème', 'Ajouter une photo']])
        # Nothing has to be scrolled to change it or close it.
        equal(page.js("$('dialog').getAnimations().forEach((one) => one.finish()); return [...document.querySelectorAll('dialog .actions button')].map((b) => [b.textContent, b.getBoundingClientRect().bottom <= innerHeight])"), [['Modifier', True], ['Fermer', True]])
        # A message does not cover them.
        equal(page.js("document.querySelector('dialog').append(Object.assign(document.createElement('div'), { id: 'toast', textContent: 'Fait' })); const { bottom } = $('#toast').getBoundingClientRect(); $('#toast').remove(); return bottom < $('dialog .actions').getBoundingClientRect().top"), True)
        entries = "[...document.querySelectorAll('dialog .name')].map((n) => n.textContent).filter((text) => /^(Vidange|Tout)/.test(text))"
        equal(page.js(f"return {entries}"), ['Vidange 5', 'Vidange 4', 'Vidange 3', 'Tout voir (5)'])
        equal(page.js(f"press('Tout voir (5)'); return [{entries}, document.activeElement.textContent.startsWith('Vidange 2')]"), [['Vidange 5', 'Vidange 4', 'Vidange 3', 'Vidange 2', 'Vidange 1'], True])
        # Its group and its room open from its title.
        equal(page.js("press('Cabanon'); const one = $('dialog h2').textContent; press('Tondeuse'); press('Outils'); return [one, $('dialog h2').textContent]"), ['Cabanon', 'Outils'])
        # In the form, the icon is folded, and told.
        equal(page.js("press('Tondeuse'); press('Modifier'); return [$('dialog .folded').open, $('dialog .folded .name').textContent]"), [False, 'Comme le domaine'])
        equal(page.js("$('dialog [name=icon][value=mower]').click(); return $('dialog .folded .name').textContent"), 'Tondeuse')
    finally:
        site.close()


def rooms(browser):
    """A room, such as the garden shed: declared, filled, moved and deleted."""
    site = static(ROOT / 'app')
    page, url = Page(browser), f'http://localhost:{site.port}/'
    tools = "const type = (text) => { const f = $('dialog [name=name]'); f.value = text; f.dispatchEvent(new Event('input', { bubbles: true })); }; const data = () => JSON.parse(localStorage['garden-home']); const kind = () => [$('dialog [name=holds]').checked, $('dialog [name=icon]:checked').value, $('dialog [name=guide]').value]; const lines = () => [...document.querySelectorAll('main .group .row')].map((r) => [r.querySelector('.name').textContent, r.querySelector('small')?.textContent ?? '', r.classList.contains('inside')]); "
    act = lambda script: page.js(tools + script)  # noqa: E731
    try:
        page.open(url)
        # The usual ones are proposed, even before the first item.
        act("tab('items'); press('Ajouter un local', 'main'); press('Local jardin')")
        equal(act("return [$('dialog [name=name]').value, kind(), $('dialog [name=insideId]').closest('label').hidden]"), ['Local jardin', [True, 'shed', ''], True])
        act("press('Enregistrer'); press('Local jardin', 'main'); press('Ajouter un élément ici')")
        equal(act("return $('dialog [name=insideId]').selectedOptions[0].textContent"), 'Local jardin')
        act("type('Tondeuse'); press('Enregistrer')")
        equal(act("return lines()"), [['Local jardin', '', False], ['Tondeuse', '', True]])
        # A name is enough, and the pool room is not the pool. What the person chose stays.
        act("$('#add').click(); type('Piscine')")
        equal(act("const one = kind(); type('Local piscine'); return [one, kind()]"), [[False, 'pool', 'pool'], [True, 'pool', '']])
        equal(act("$('dialog [name=holds]').click(); const one = kind(); type('Sauna'); return [one[0], kind()[0]]"), [False, False])
        act("press('Annuler')")
        # A room has tasks and problems like any item.
        act("press('Local jardin', 'main'); press('Signaler un problème'); fill('name', 'Fuite'); press('Enregistrer'); tab('tasks'); press('Signaler un problème', 'main')")
        equal(act("return [...$('dialog [name=subject]').options].map((o) => o.textContent)"), ['Jardin', 'Jardin › Local jardin', 'Jardin › Local jardin › Tondeuse'])
        act("press('Annuler'); tab('settings'); $('main [data-view=areas]').click(); press('Ajouter un domaine', 'main'); fill('name', 'Maison'); press('Enregistrer')")
        # In another area, the rooms of the first one are not proposed.
        act("tab('items'); press('Tondeuse', 'main')")
        equal(act("return $('dialog hgroup p').textContent"), 'Local jardin · Jardin')
        act("press('Modifier'); fill('areaId', data().areas[1].id)")
        equal(act("const f = $('dialog [name=insideId]'); return [f.value, f.closest('label').hidden]"), ['', True])
        # A room takes what it contains with it, and leaves it when it is deleted.
        act("press('Annuler'); press('Local jardin', 'main'); press('Modifier'); fill('areaId', data().areas[1].id); press('Enregistrer')")
        equal(act("return data().items.map((x) => x.areaId === data().areas[1].id)"), [True, True])
        act("press('Local jardin', 'main'); press('Supprimer')")
        equal(act("const text = $('dialog .message').textContent; press('Supprimer'); return [text, lines()]"), ["Supprimer «\u00a0Local jardin\u00a0» ? Ses problèmes non résolus seront aussi supprimés (1). Ce qu'il contient reste dans le domaine (1).", [['Tondeuse', '', False]]])

        # A room drawn on the plan becomes one of these, and shows what it contains.
        page.js("const home = data(); home.plan = { levels: [{ id: 'ground', name: '', floor: 0, updatedAt: '1970-01-01T00:00:00.000Z' }], openings: [], shapes: [['s1', 'Garage', 0], ['s2', 'Salon', 5]].map(([id, name, x]) => ({ id, name, levelId: 'ground', kind: 'room', points: [[x, 0], [x + 4, 0], [x + 4, 3], [x, 3]], updatedAt: '2026-12-01T10:00:00.000Z' })) }; localStorage['garden-home'] = JSON.stringify(home); dispatchEvent(new StorageEvent('storage', { key: 'garden-home' }))".replace('data()', "JSON.parse(localStorage['garden-home'])"))
        act("tab('plan')")
        browser.wait("document.querySelector('[data-key=shape-s1]')", 'the plan to be drawn')
        enter = "$('[data-key=shape-s1]').focus(); $('[data-key=shape-s1]').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); "
        act(enter + "press('En faire un local')")
        equal(act("const f = $('dialog [name=shapeId]'); return [$('dialog [name=name]').value, kind(), f.selectedOptions[0].textContent, f.options.length]"), ['Garage', [True, 'garage', ''], 'Rez-de-chaussée › Garage', 3])
        act("press('Enregistrer')")
        browser.wait("document.querySelector('.canvas [data-hit=item]')", 'the room to be on the plan')
        act("tab('items'); press('Garage', 'main'); press('Ajouter un élément ici'); type('Vélo'); press('Enregistrer'); tab('plan')")
        browser.wait("document.querySelector('[data-key=shape-s1]')", 'the plan to be drawn')
        act(enter)
        equal(act("return [...document.querySelectorAll('dialog .name')].map((n) => n.textContent)"), ['Garage', 'Vélo', 'Ajouter un élément ici', 'Choisir un mur', 'Signaler un problème'])
        # What is added in a room stays in it, even with the name of a usual one.
        act("press('Garage'); press('Ajouter un élément ici'); type('Sauna')")
        equal(act("return [kind()[0], $('dialog [name=insideId]').selectedOptions[0].textContent]"), [False, 'Garage'])
        act("press('Annuler')")
        # Changing something else keeps the link, even when the drawing became a zone.
        page.js("const home = JSON.parse(localStorage['garden-home']); home.plan.shapes[0].kind = 'terrace'; localStorage['garden-home'] = JSON.stringify(home); dispatchEvent(new StorageEvent('storage', { key: 'garden-home' }))")
        act("tab('items'); press('Garage', 'main'); press('Modifier'); fill('notes', 'Clé sous le pot'); press('Enregistrer'); press('Garage', 'main')")
        equal(act("const room = data().items.find((x) => x.name === 'Garage'); return [room.notes, room.shapeId]"), ['Clé sous le pot', 's1'])
        # From its form, it is another room of the plan, then none.
        act("press('Modifier'); fill('shapeId', 's2'); press('Enregistrer')")
        equal(act("const [room] = data().items.filter((x) => x.name === 'Garage'); return [room.shapeId, 'spot' in room]"), ['s2', False])
        act("tab('items'); press('Garage', 'main'); press('Modifier'); fill('shapeId', ''); press('Enregistrer'); press('Garage', 'main')")
        equal(act("return ['shapeId' in data().items.find((x) => x.name === 'Garage'), $('dialog dl') !== null && $('dialog dl').textContent.includes('Pièce du plan')]"), [False, False])
    finally:
        site.close()


def groups(browser):
    """Similar items, such as the roses: grouped, with a single task that is done for some of them, then for the others."""
    site = static(ROOT / 'app')
    page, url = Page(browser), f'http://localhost:{site.port}/'
    tools = "const type = (text) => { const f = $('dialog [name=name]'); f.value = text; f.dispatchEvent(new Event('input', { bubbles: true })); }; const data = () => JSON.parse(localStorage['garden-home']); const boxes = () => [...document.querySelectorAll('dialog .group label')].map((r) => [r.querySelector('.name').textContent, r.querySelector('input').checked, r.querySelector('input').disabled]); const tick = (text) => [...document.querySelectorAll('dialog .group label')].find((r) => r.querySelector('.name').textContent === text).querySelector('input').click(); const details = () => [...document.querySelectorAll('main .group .row')].map((r) => [r.querySelector('.name').textContent, r.querySelector('small')?.textContent ?? '']); const open = () => data().tasks.filter((x) => !x.deletedAt); "
    act = lambda script: page.js(tools + script)  # noqa: E731
    try:
        page.open(url)
        act("tab('items'); for (const name of ['Rosier blanc', 'Rosier rouge', 'Haie']) { $('#add').click(); type(name); fill('guide', ''); press('Enregistrer'); }")
        act("for (const name of ['Rosier blanc', 'Rosier rouge']) { press(name, 'main'); press('Ajouter une tâche'); fill('name', 'Arroser'); press('Enregistrer'); }")
        # The items like the name are ticked. The guide proposes the tasks of the group: none here.
        act("press('Regrouper des éléments', 'main'); type('Rosiers')")
        equal(act("return [$('dialog [name=guide]').value, $('dialog [name=holds]').closest('label').hidden, [...document.querySelectorAll('dialog [name^=member-]')].map((x) => x.checked)]"), ['rose', True, [False, True, True]])
        act("for (const box of document.querySelectorAll('dialog [name^=care-]')) box.click(); press('Enregistrer')")
        # The tasks that both have are joined, once it is accepted.
        equal(act("return [$('dialog h2').textContent, boxes(), open().length]"), ['Réunir les tâches identiques', [['Arroser', True, False]], 2])
        act("press('Enregistrer')")
        equal(act("return [open().map((x) => x.name), details()]"), [['Arroser'], [['Rosiers', '2 éléments'], ['Haie', '']]])
        equal(act("$('main .search').value = 'rouge'; $('main .search').dispatchEvent(new Event('input')); const found = details(); $('main .search').value = ''; $('main .search').dispatchEvent(new Event('input')); return found"), [['Rosier rouge', 'Rosiers']])
        # Done for one of them: a line in the journal, and the task stays for the other.
        act("tab('tasks'); $('main .task .done').click()")
        equal(act("return boxes()"), [['Rosier blanc', True, False], ['Rosier rouge', True, False]])
        act("press('Tout cocher ou décocher'); press(\"C'est fait\")")
        equal(act("return [$('dialog').open, $('#toast').textContent]"), [True, 'Choisissez au moins un élément.'])
        act("tick('Rosier blanc'); press(\"C'est fait\")")
        equal(act("return [$('dialog').open, $('#toast').textContent.includes('reste 1'), details()[0][0], details()[0][1].includes('reste 1 sur 2')]"), [False, True, 'Arroser', True])
        act("tab('journal'); press('Arroser', 'main')")
        equal(act("return $('dialog dl').textContent.includes('Fait pourRosier blanc')"), True)
        act("press('Modifier')")
        equal(act("return $('dialog [name=name]')"), None)
        act("press('Annuler'); tab('items'); press('Rosiers', 'main'); press('Rosier blanc')")
        equal(act("return [$('dialog hgroup p').textContent, document.querySelectorAll('dialog .task').length]"), ['Rosiers · Jardin', 0])
        # From the page of an item, only this one is ticked.
        act("press('Fermer'); press('Rosiers', 'main'); press('Rosier rouge'); $('dialog .task .done').click()")
        equal(act("return boxes()"), [['Rosier rouge', True, False], ['Rosier blanc', True, True]])
        act("press(\"C'est fait\")")
        equal(act("return [$('dialog h2').textContent, document.querySelectorAll('dialog .task').length, data().entries.length]"), ['Rosier rouge', 0, 2])
        # Undone, it is to do again for this one only.
        act("press('Annuler', '#toast')")
        equal(act("return [document.querySelectorAll('dialog .task').length, data().entries.filter((x) => !x.deletedAt).length]"), [1, 1])
        # An item added by another device while the form is open stays in the group.
        act("press('Fermer'); press('Rosiers', 'main'); press('Modifier')")
        page.js("const home = JSON.parse(localStorage['garden-home']); const group = home.items.find((x) => x.gathers); home.items.push({ ...home.items[2], id: 'elsewhere', name: 'Rosier vert', groupId: group.id }); localStorage['garden-home'] = JSON.stringify(home); dispatchEvent(new StorageEvent('storage', { key: 'garden-home' }))")
        act("type('Mes rosiers'); press('Enregistrer')")
        equal(act("return details()"), [['Mes rosiers', '3 éléments'], ['Haie', '']])
        # Moved to another area, with what it contains, even opened from the plan.
        page.js("const home = JSON.parse(localStorage['garden-home']); const updatedAt = '2026-12-01T10:00:00.000Z'; home.areas.push({ id: 'a2', name: 'Terrasse', icon: 'garden', updatedAt }); home.plan = { levels: [{ id: 'ground', name: '', floor: 0, updatedAt }], openings: [], shapes: [{ id: 's1', name: 'Serre', levelId: 'ground', kind: 'room', points: [[0, 0], [9, 0], [9, 9], [0, 9]], updatedAt }] }; home.items.find((x) => x.gathers).spot = { levelId: 'ground', x: 4, y: 4 }; localStorage['garden-home'] = JSON.stringify(home); dispatchEvent(new StorageEvent('storage', { key: 'garden-home' }))")
        act("tab('plan')")
        browser.wait("document.querySelector('[data-key=shape-s1]')", 'the plan to be drawn')
        act("const room = $('[data-key=shape-s1]'); room.focus(); room.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); press('Mes rosiers'); press('Modifier'); fill('areaId', 'a2'); press('Enregistrer')")
        equal(act("const { items } = data(); const { id } = items.find((x) => x.gathers); return items.filter((x) => x.groupId === id && x.areaId === 'a2').length"), 3)
        act("tab('items'); press('Mes rosiers', 'main'); press('Modifier'); fill('areaId', 'garden'); type('Rosiers'); press('Enregistrer')")
        act("press('Rosiers', 'main'); press('Rosier vert'); press('Supprimer'); press('Supprimer'); press('Rosiers', 'main'); press('Rosier rouge')")
        # Something added in the group is in it. Deleting the group keeps what it contains.
        act("press('Fermer'); press('Rosiers', 'main'); press('Ajouter un élément ici'); type('Rosier jaune'); press('Enregistrer')")
        equal(act("return details()"), [['Rosiers', '3 éléments'], ['Haie', '']])
        act("press('Rosiers', 'main'); press('Supprimer'); press('Supprimer')")
        equal(act("return names()"), ['Haie', 'Rosier blanc', 'Rosier jaune', 'Rosier rouge'])
    finally:
        site.close()


def usual_groups(browser):
    """The automatic watering, the well and the pool: a usual group is made empty, then its usual parts are added."""
    site = static(ROOT / 'app')
    page, url = Page(browser), f'http://localhost:{site.port}/'
    act = lambda script: page.js("const data = () => JSON.parse(localStorage['garden-home']); const chips = () => [...document.querySelectorAll('dialog .usual button')].map((b) => b.textContent); " + script)  # noqa: E731
    try:
        page.open(url)
        act("tab('items'); press('Regrouper des éléments', 'main')")
        equal(act("return chips()"), ['Arrosage automatique', 'Puits', 'Filtration de la piscine'])
        act("press('Arrosage automatique')")
        equal(act("return [$('dialog [name=name]').value, $('dialog [name=guide]').value]"), ['Arrosage automatique', 'irrigation'])
        # Its page opens at once, to add what it is made of. Two sprinklers have two names.
        act("press('Enregistrer')")
        equal(act("return $('dialog h2').textContent"), 'Arrosage automatique')
        act("press('Ajouter un élément ici')")
        equal(act("return chips()"), ['Arroseur', 'Goutte-à-goutte', 'Électrovanne', "Programmateur d'arrosage"])
        act("press('Arroseur'); press('Enregistrer')")
        act("press('Arrosage automatique', 'main'); press('Ajouter un élément ici'); press('Arroseur')")
        equal(act("return [$('dialog [name=name]').value, $('dialog [name=guide]').value]"), ['Arroseur 2', 'sprinkler'])
        act("press('Enregistrer'); press('Annuler')")  # what the two sprinklers have in common is not joined
        # Draining is for the whole watering: about its own time, and done at once.
        act("press('Arrosage automatique', 'main'); [...document.querySelectorAll('dialog .task .row')].find((r) => r.querySelector('.name').textContent.startsWith(\"Vider l'arrosage\")).click()")
        equal(act("return [...document.querySelectorAll('dialog dd')].map((d) => d.textContent.replaceAll('\u00a0', ' ')).includes('environ 15 min')"), True)
        act("press(\"C'est fait\"); press(\"C'est fait\")")
        equal(act("const { entries } = data(); return [$('dialog').open, entries.length, Boolean(entries[0].taskId), entries[0].doneIds.length]"), [False, 1, True, 2])
        # A pump that exists is ticked for the group of the pool.
        act("$('#add').click(); fill('name', 'Pompe de piscine'); $('dialog [name=name]').dispatchEvent(new Event('input', { bubbles: true })); press('Enregistrer'); press('Regrouper des éléments', 'main'); press('Filtration de la piscine')")
        equal(act("return [...document.querySelectorAll('dialog .members label')].map((l) => [l.querySelector('.name').textContent, l.querySelector('input').checked])"), [['Pompe de piscine', True]])
        act("press('Enregistrer')")
        equal(act("const { items } = data(); const group = items.find((i) => i.guide === 'poolFiltration'); return items.filter((i) => i.groupId === group.id).map((i) => i.guide)"), ['poolPump'])
        # A group can also be made from an item: a new one, or one that exists. The usual one of what is added is proposed.
        act("$('#add').click(); fill('name', 'Vessie'); $('dialog [name=name]').dispatchEvent(new Event('input', { bubbles: true }))")
        equal(act("const { groupId, groupName } = $('dialog form').elements; return [[...groupId.options].map((o) => o.textContent), groupName.required, groupName.checkVisibility()]"), [['Aucun', 'Arrosage automatique', 'Filtration de la piscine', 'Nouveau groupe…'], False, False])
        act("fill('groupId', 'new')")
        equal(act("const { groupName } = $('dialog form').elements; return [groupName.value, groupName.required, groupName.checkVisibility()]"), ['Puits', True, True])
        act("press('Enregistrer')")
        act("$('#add').click(); fill('name', 'Banc'); press('Enregistrer'); press('Banc', 'main'); press('Modifier'); fill('groupId', 'new'); fill('groupName', 'Mobilier'); press('Enregistrer')")
        equal(act("const { items } = data(); const groupOf = (name) => items.find((i) => i.id === items.find((one) => one.name === name).groupId); return ['Vessie', 'Banc'].map((name) => [groupOf(name).name, groupOf(name).gathers])"), [['Puits', True], ['Mobilier', True]])
        # What is put in a group is not one, whatever its name.
        act("$('#add').click(); fill('groupId', data().items.find((i) => i.name === 'Puits').id); fill('name', 'Forage'); $('dialog [name=name]').dispatchEvent(new Event('input', { bubbles: true }))")
        equal(act("const { gathers, groupId } = $('dialog form').elements; return [gathers.checked, groupId.selectedOptions[0].textContent]"), [False, 'Puits'])
        act("press('Annuler')")
        # A task that its group has is not proposed again, unless it becomes a group and leaves it.
        act("$('#add').click(); fill('name', 'Réseau du fond'); fill('guide', 'irrigation'); fill('groupId', data().items.find((i) => i.name === 'Arrosage automatique').id)")
        equal(act("const ticked = () => $('dialog [name=care-irrigationDrain]').checked; const one = ticked(); $('dialog [name=gathers]').click(); return [one, ticked()]"), [False, True])
        act("press('Annuler')")
        # A group is never in itself.
        equal(act("press('Puits', 'main'); press('Modifier'); $('dialog [name=gathers]').click(); return [...$('dialog form').elements.groupId.options].some((o) => o.textContent === 'Puits')"), False)
        act("press('Annuler')")
        # Another device makes a group of it while its form is open: saving the notes changes nothing about that.
        act("$('#add').click(); fill('name', 'Nichoir'); press('Enregistrer'); press('Nichoir', 'main'); press('Modifier'); const home = data(); const updatedAt = '2099-01-01T00:00:00.000Z'; const bench = home.items.find((i) => i.name === 'Nichoir'); Object.assign(bench, { gathers: true, updatedAt }); home.items.push({ ...bench, id: 'plank', name: 'Planche', gathers: undefined, groupId: bench.id, heldIn: 'garden' }); localStorage['garden-home'] = JSON.stringify(home); dispatchEvent(new StorageEvent('storage', { key: 'garden-home' })); fill('notes', 'En chêne'); press('Enregistrer')")
        equal(act("const { items } = data(); const bench = items.find((i) => i.name === 'Nichoir'); return [bench.notes, bench.gathers, items.find((i) => i.id === 'plank').groupId === bench.id]"), ['En chêne', True, True])
        # An item that has the name of a usual group is one, unless it is unticked. It becomes one later too, with the parts that exist.
        typed = "$('#add').click(); fill('name', 'Arrosage automatique'); $('dialog [name=name]').dispatchEvent(new Event('input', { bubbles: true })); "
        equal(act(typed + "const { gathers, holds } = $('dialog form').elements; return [gathers.checked, holds.checkVisibility(), $('dialog .members').parentNode.checkVisibility()]"), [True, True, True])
        # A room or a group, never both: ticking one unticks the other.
        equal(act("const { gathers, holds } = $('dialog form').elements; holds.click(); const one = [gathers.checked, holds.checked, gathers.checkVisibility()]; gathers.click(); return [one, [gathers.checked, holds.checked]]"), [[False, True, True], [True, False]])
        act("$('dialog [name=gathers]').click(); press('Enregistrer')")
        equal(act("return [$('dialog').open, data().items.at(-1).gathers ?? false]"), [False, False])
        act("$('#add').click(); fill('name', 'Électrovanne'); $('dialog [name=name]').dispatchEvent(new Event('input', { bubbles: true })); press('Enregistrer'); [...document.querySelectorAll('main .row')].filter((r) => r.querySelector('.name').textContent === 'Arrosage automatique').at(-1).click(); press('Modifier'); $('dialog [name=gathers]').click()")
        equal(act("return [...document.querySelectorAll('dialog .members label')].filter((l) => l.querySelector('input').checked).map((l) => l.querySelector('.name').textContent)"), ['Électrovanne'])
        act("press('Enregistrer')")
        equal(act("const { items } = data(); const [valve] = items.filter((i) => i.name === 'Électrovanne'); return [items.find((i) => i.id === valve.groupId).name, items.find((i) => i.id === valve.groupId).gathers]"), ['Arrosage automatique', True])
    finally:
        site.close()


def tasks(browser):
    site = static(ROOT / 'app')
    page, url = Page(browser), f'http://localhost:{site.port}/'
    # The groups on screen, with their tasks.
    plan = "const under = (n) => (n && !n.matches('.section, details') ? [...n.querySelectorAll('.name'), ...under(n.nextElementSibling)] : []); return [...document.querySelectorAll('main .section')].map((s) => [s.textContent, under(s.nextElementSibling).map((n) => n.textContent)])"
    day = "((n) => { const d = new Date(); d.setDate(d.getDate() + n); return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-'); })"
    try:
        page.open(url)
        page.js("tab('items'); $('#add').click(); fill('name', 'Pelouse'); press('Enregistrer')")
        # From the page of an item, the task is about this item.
        page.js(f"press('Pelouse', 'main'); press('Ajouter une tâche'); fill('name', 'Tondre'); fill('unit', 'day'); fill('every', '10'); fill('due', {day}(-5)); press('Enregistrer')")
        page.js(f"tab('tasks'); $('#add').click(); fill('name', 'Ranger'); window.onceHidden = $('dialog .pair').lastChild.hidden; press('Enregistrer')")
        page.js(f"$('#add').click(); fill('name', 'Semer'); fill('due', {day}(60)); press('Enregistrer')")
        equal(page.js(plan), [['En retard', ['Tondre']], ['À faire maintenant', ['Ranger']], ['Plus tard (1)', ['Semer']]])
        equal(page.js("return [window.onceHidden, $('main .item-title').textContent === 'Pelouse']"), [True, True])

        # On the page of the item, no task looks done, even the one whose button has the focus: the page has it first.
        page.js("$('dialog').style.maxHeight = '12rem'; tab('items'); press('Pelouse', 'main')")  # too long for its dialog, whatever the size of the window
        # A long page starts at its top.
        equal(page.js("const dialog = $('dialog'); return [dialog.scrollHeight > dialog.clientHeight, dialog.scrollTop]"), [True, 0])
        ticked = "getComputedStyle($('dialog .done svg')).color !== 'rgba(0, 0, 0, 0)'"
        equal(page.js(f"const first = [document.activeElement.className, {ticked}]; $('dialog .done').focus(); return [...first, document.activeElement.className, {ticked}]"), ['sheet', False, 'done', False])
        page.js("$('dialog').style.maxHeight = ''")
        # The page that takes its place has the focus too.
        equal(page.js("press('Tondre'); return [$('dialog h2').textContent, document.activeElement.className]"), ['Tondre', 'sheet'])
        # A form still starts in its first field.
        page.js("$('dialog').close(); $('#add').click()")
        equal(page.js("return document.activeElement.name"), 'name')
        page.js("press('Annuler'); tab('tasks')")

        # Nothing is done before the day is confirmed. Done the day before, the next date is counted from there.
        page.js("$('main .done').click()")
        equal(page.js(f"const date = $('dialog [name=date]'); return [$('dialog h2').textContent, date.value === {day}(0), date.max === {day}(0), $('dialog [name=byId]')]"), ['Tondre', True, True, None])
        page.js("press('Annuler')")
        equal(page.js(plan)[0], ['En retard', ['Tondre']])
        page.js(f"$('main .done').click(); fill('date', {day}(-1)); press(\"C'est fait\"); press('Tondre', 'main'); press('Modifier')")
        equal(page.js(f"return $('dialog [name=due]').value === {day}(9)"), True)
        page.js("press('Annuler'); press('Annuler', '#toast')")

        # Done today, then undone.
        page.js("$('main .done').click(); press(\"C'est fait\")")
        equal(page.js(plan), [['À faire maintenant', ['Ranger']], ['À venir (1)', ['Tondre']], ['Plus tard (1)', ['Semer']]])
        page.js("press('Annuler', '#toast')")
        equal(page.js(plan)[0], ['En retard', ['Tondre']])
        page.js("$('main .done').click(); press(\"C'est fait\"); press('Tondre', 'main'); press('Modifier')")
        equal(page.js(f"return [$('dialog [name=due]').value === {day}(10), $('dialog select').selectedOptions[0].textContent]"), [True, 'Jardin › Pelouse'])
        page.js("press('Annuler')")

        # Put off, from the page of the task.
        page.js(f"press('Ranger', 'main'); press('Planifier'); fill('due', {day}(1)); press('Enregistrer')")
        page.open(url)
        equal(page.js(plan), [['À venir (2)', ['Ranger', 'Tondre']], ['Plus tard (1)', ['Semer']]])
        equal(page.js("return $('main .empty').textContent"), 'Rien à faire pour le moment.')

        # A task to do once is over.
        page.js("press('Ranger', 'main'); press(\"C'est fait\"); press(\"C'est fait\")")
        equal(page.js(plan)[0], ['À venir (1)', ['Tondre']])

        # Deleting an item says what goes with it.
        page.js("tab('items'); press('Pelouse', 'main'); press('Supprimer')")
        equal(page.js("const text = $('dialog .message').textContent; press('Supprimer'); tab('tasks'); return text"), 'Supprimer «\u00a0Pelouse\u00a0» ? Ses tâches seront aussi supprimées (1).')
        equal(page.js(plan), [['Plus tard (1)', ['Semer']]])
    finally:
        site.close()


def by_place(browser):
    """What is to do, by place in each group: an area, then a room or a group that has several tasks. The dates are told from today."""
    site = static(ROOT / 'app')
    page, url = Page(browser), f'http://localhost:{site.port}/'
    shown = "return [...document.querySelectorAll('main :is(h2, h3, summary, .item-title, .task)')].map((n) => n.matches('.item-title') ? `# ${n.textContent}` : n.matches('.task') ? [n.querySelector('.name').textContent, n.querySelector('small')?.textContent ?? '', n.querySelector('.mark')?.textContent ?? ''] : n.textContent)"
    try:
        page.open(url)
        page.js("$('#add').click(); fill('name', 'Ranger'); press('Enregistrer')")
        # A single area is not told.
        equal(page.js(shown), ['À faire maintenant', ['Ranger', '', '']])
        page.js("""const home = JSON.parse(localStorage['garden-home']); const updatedAt = '2026-12-01T10:00:00.000Z';
          const day = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-'); };
          const item = (id, name, more) => home.items.push({ id, areaId: 'house', name, place: '', notes: '', updatedAt, ...more });
          const task = (name, itemId, due) => home.tasks.push({ ...home.tasks[0], id: name, areaId: 'house', itemId, name, due });
          home.areas.push({ id: 'house', name: 'Maison', icon: 'house', updatedAt });
          item('garage', 'Garage', { holds: true }); item('mower', 'Tondeuse', { insideId: 'garage', heldIn: 'house' }); item('boiler', 'Chaudière');
          const problem = (name, areaId, itemId, priority) => ({ id: name, areaId, itemId, name, notes: '', action: 'repair', priority, since: day(-3), solved: null, createdAt: updatedAt, updatedAt });
          home.problems = [problem('Fuite', 'house', 'boiler', 'high'), problem('Planche', 'garden', null, 'normal')];
          task('Purger', 'boiler', day(-3)); task('Aérer', 'garage', day(0)); task('Affûter', 'mower', day(0)); task('Régler', 'boiler', day(1));
          localStorage['garden-home'] = JSON.stringify(home); dispatchEvent(new StorageEvent('storage', { key: 'garden-home' }))""")
        equal(page.js(shown), [# The name of an item is at the top of its card, and not on its lines.
              'Problèmes', 'Maison', '# Chaudière', ['Fuite', 'À réparer · depuis 3\u00a0j', 'Priorité haute'], 'Jardin', ['Planche', 'À réparer · depuis 3\u00a0j', ''], 'En retard', 'Maison', '# Chaudière', ['Purger', '', '−3\u00a0j'],
              'À faire maintenant', 'Jardin', ['Ranger', '', ''], 'Maison · Garage', ['Aérer', '', ''], '# Tondeuse', ['Affûter', '', ''], 'À venir (1)', 'Maison', '# Chaudière', ['Régler', '', 'Demain']])
        # The day at a glance, without any duration as none is known. What is to come is folded, and stays as the person left it.
        equal(page.js("return [[...document.querySelectorAll('.summary > div')].map((n) => n.textContent), $('main details').open]"), [['2 problèmes', '1 en retard', '3 à faire'], False])
        # A long duration stays in its tile, even on a narrow phone, and an advice of the weather would not touch the tiles.
        page.js("""const home = JSON.parse(localStorage['garden-home']); home.tasks.find((t) => t.name === 'Purger').duration = 85;
          localStorage['garden-home'] = JSON.stringify(home); dispatchEvent(new StorageEvent('storage', { key: 'garden-home' })); $('main').style.width = '300px'""")
        equal(page.js("const tiles = [...document.querySelectorAll('.summary > div')]; return [tiles.length, tiles.every((n) => n.scrollWidth <= n.clientWidth), parseFloat(getComputedStyle($('.summary')).marginBottom) > 0]"), [4, True, True])
        page.js("""const home = JSON.parse(localStorage['garden-home']); for (const task of home.tasks) delete task.duration;
          localStorage['garden-home'] = JSON.stringify(home); dispatchEvent(new StorageEvent('storage', { key: 'garden-home' })); $('main').style.width = ''; $('main summary').click()""")
        browser.wait("document.querySelector('main details').open", 'what is to come to be unfolded')
        page.js("window.dispatchEvent(new StorageEvent('storage', { key: 'garden-home' }))")
        equal(page.js("return $('main details').open"), True)
        # Limited to an area, only its rooms are told. The slot is a button, and not one of the filters.
        page.js("filterBy({ area: 'Maison' })")
        equal(page.js("return [...document.querySelectorAll('main h3')].map((h) => h.textContent)"), ['Garage'])
        # What is in the area alone keeps its name when it comes under the title of a room. The time never seems to go back from a unit to the next one.
        page.js("""const home = JSON.parse(localStorage['garden-home']); const day = (n) => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10);
          for (const task of home.tasks) task.due = { 'Aérer': day(63), 'Affûter': day(60), 'Purger': day(20) }[task.name] ?? '2099-01-01';
          localStorage['garden-home'] = JSON.stringify(home); dispatchEvent(new StorageEvent('storage', { key: 'garden-home' }))""")
        late = page.js(shown)[page.js(shown).index('En retard'):]
        equal([late[1], late[2][0], late[3], late[4][0], *late[5:8]], ['Garage', 'Aérer', '# Tondeuse', 'Affûter', 'Maison', '# Chaudière', ['Purger', '', '−2\u00a0sem.']])
        equal([late[2][2], late[4][2] in ('−8\u00a0sem.', '−2\u00a0mois')], ['−2\u00a0mois', True])
        equal(page.js("return [$('.filter [data-key=slot]'), $('[data-key=slot]').ariaPressed]"), [None, None])
        # An advice of the weather, that comes just after, does not touch it.
        equal(page.js("const advice = document.createElement('div'); advice.className = 'group advice'; $('[data-key=slot]').after(advice); const gap = advice.getBoundingClientRect().top - $('[data-key=slot]').getBoundingClientRect().bottom; advice.remove(); return gap > 8"), True)
        page.js("$('[data-key=slot]').click()")
        equal(page.js("return $('dialog h2').textContent"), 'Prévoir un créneau de travail')
    finally:
        site.close()


def journal(browser):
    site = static(ROOT / 'app')
    page, url = Page(browser), f'http://localhost:{site.port}/'
    rows = "return [...document.querySelectorAll('main .row')].map((r) => [r.querySelector('.name').textContent, r.querySelector('small')?.textContent ?? ''])"
    titles = "return [...document.querySelectorAll('main :is(h2, h3)')].map((h) => h.textContent)"
    try:
        page.open(url)
        page.js("tab('items'); $('#add').click(); fill('name', 'Haie'); press('Enregistrer'); press('Haie', 'main'); press('Ajouter une tâche'); fill('name', 'Tailler'); fill('unit', 'year'); press('Enregistrer')")
        page.js("tab('tasks'); $('main .done').click(); press(\"C'est fait\"); tab('journal'); press('Tailler', 'main'); press('Modifier')")
        # What comes from a task keeps its name. The date and the comment are corrected.
        equal(page.js("return $('dialog [name=name]')"), None)
        page.js("fill('date', '2024-02-29'); fill('comment', 'Très <i>haute</i>'); press('Enregistrer')")
        # The date is told once, above the lines, and the item at the top of its card. A single area is not told.
        equal([page.js(rows)[0][0], page.js("return $('main .item-title').textContent"), page.js(titles)], ['Tailler', 'Haie', ['février 2024', 'jeudi 29']])
        equal(page.js("return [$('main .mark'), $('main .comment').textContent]"), [None, 'Très <i>haute</i>'])
        equal(page.js("tab('items'); press('Haie', 'main'); const { textContent } = $('dialog .row:has(.comment) .mark'); press('Fermer'); return textContent"), '29 févr. 2024')
        page.js("tab('tasks')")
        equal(page.js("const mark = $('main .mark'); return [$('main .item-title').textContent, /^−\\d+\\s(mois|ans)$/.test(mark.textContent), /^Retard de \\d+\\s(mois|ans)$/.test(mark.ariaLabel), mark.className]"), ['Haie', True, True, 'mark pressing'])

        # Something done without a task. Each choice of what it is about appears once.
        page.js("tab('journal'); $('#add').click()")
        equal(page.js("return [...$('dialog [name=subject]').querySelectorAll('option, optgroup')].map((o) => o.label)"), ['Jardin', 'Jardin › Haie'])
        page.js("fill('name', 'Désherber'); fill('date', '2024-03-01'); press('Enregistrer')")
        equal([page.js(rows)[0], page.js(titles)], [['Désherber', ''], ['mars 2024', 'vendredi 1', 'février 2024', 'jeudi 29']])

        # The past of an item is on its page, and stays in the journal without it.
        page.js("tab('items'); press('Haie', 'main')")
        equal(page.js("return $('dialog').textContent.includes('29 févr. 2024')"), True)
        page.js("press('Supprimer'); press('Supprimer'); tab('journal')")
        equal(page.js("return $('main .item-title').textContent"), 'Haie')
        page.js("press('Tailler', 'main'); press('Supprimer'); press('Supprimer')")
        equal(page.js('return names()'), ['Désherber'])

        # What was done the same day is together, today and yesterday are named, and by area as soon as there are two. The choice of the view is not a filter.
        page.js("""const home = JSON.parse(localStorage['garden-home']); const day = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
          home.areas.push({ id: 'h', name: 'Maison', icon: 'house', updatedAt: home.entries[0].updatedAt });
          for (const [id, areaId, name, n] of [['a', 'h', 'Aérer', 0], ['b', 'garden', 'Arroser', 0], ['c', 'h', 'Balayer', 1]]) home.entries.push({ ...home.entries.find((e) => e.name === 'Désherber'), id, areaId, name, date: day(n) });
          localStorage['garden-home'] = JSON.stringify(home); dispatchEvent(new StorageEvent('storage', { key: 'garden-home' }))""")
        lines = "return [...document.querySelectorAll('main :is(h3, h4, .row)')].map((n) => n.matches('.row') ? [n.querySelector('.name').textContent] : n.textContent.split(',')[0])"
        equal(page.js(lines), ["Aujourd'hui", 'Jardin', ['Arroser'], 'Maison', ['Aérer'], 'Hier', 'Maison', ['Balayer'], 'vendredi 1', 'Jardin', ['Désherber']])
        equal(page.js("return [$('.views [aria-pressed=true]').textContent, $('.filter [data-key^=journal]')]"), ['Journal', None])
        # The icon of the item is at the top of its card, and of the page. A check starts the line.
        page.js("""const home = JSON.parse(localStorage['garden-home']); const at = { updatedAt: home.entries[0].updatedAt };
          home.items.push({ ...home.items[0], id: 'i', areaId: 'h', name: 'Chaudière', icon: 'boiler', deletedAt: undefined, ...at }); home.entries.find(({ id }) => id === 'a').itemId = 'i';
          home.tasks.push({ id: 't', areaId: 'h', itemId: 'i', name: 'Purger', notes: '', repeat: null, season: null, due: null, dueFrom: null, createdAt: at.updatedAt, ...at });
          localStorage['garden-home'] = JSON.stringify(home); dispatchEvent(new StorageEvent('storage', { key: 'garden-home' }));
          window.glyph = (selector) => $(`${selector} path`)?.getAttribute('d').slice(0, 12)""")
        boiler, check = 'M6 3h12v15H6', 'm6 12.500 4 '
        equal(page.js("return [glyph('main .item-title'), glyph('main .row > svg'), document.querySelectorAll('main small > svg').length]"), [boiler, check, 0])
        equal(page.js("press('Aérer', 'main'); const found = [glyph('dialog hgroup'), $('dialog hgroup p').textContent]; press('Fermer'); return found"), [boiler, 'Chaudière · Maison'])
        equal(page.js("press('Balayer', 'main'); const found = glyph('dialog hgroup') ?? null; press('Fermer'); return found"), None)
        equal(page.js("tab('tasks'); const found = glyph('main .item-title'); press('Purger', 'main'); const inside = glyph('dialog hgroup'); press('Fermer'); tab('journal'); return [found, inside]"), [boiler, boiler])
        page.js("filterBy({ area: 'Maison' })")
        equal(page.js("return [names(), $('main h4')]"), [['Aérer', 'Balayer'], None])
        # Once its area is deleted, what was done stays, under its name.
        page.js("filterBy({}); tab('settings'); $('main [data-view=areas]').click(); press('Maison', 'main'); press('Supprimer le domaine'); press('Supprimer'); tab('journal')")
        equal(page.js(lines), ["Aujourd'hui", ['Arroser'], 'Maison', ['Aérer'], 'Hier', 'Maison', ['Balayer'], 'vendredi 1', ['Désherber']])
    finally:
        site.close()


def agenda(browser):
    """The other view of the journal: a month, the day that is chosen, what is late on today, and a task that is given up."""
    site = static(ROOT / 'app')
    page, url = Page(browser), f'http://localhost:{site.port}/'
    tools = "const data = () => JSON.parse(localStorage['garden-home']); const day = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-'); }; const cell = (n) => $(`[data-key=day-${day(n)}]`); const marks = (n) => [...cell(n).querySelectorAll('i')].map((i) => i.className); const titles = () => [...document.querySelectorAll('main h3')].map((h) => h.textContent); const goTo = (n) => { const target = day(n).slice(0, 7); while ($('.month .day').dataset.key.slice(4, 11) !== target) $(`[data-key=agenda-${$('.month .day').dataset.key.slice(4, 11) < target ? 'after' : 'before'}]`).click(); cell(n).click(); }; "
    act = lambda script: page.js(tools + script)  # noqa: E731
    try:
        page.open(url)
        act("const plant = (name, due, unit) => { $('#add').click(); fill('name', name); if (unit) { fill('unit', unit); fill('every', '40'); } fill('due', due); press('Enregistrer'); }; plant('Tailler', day(-60), 'day'); plant('Peindre', day(-5)); plant('Semer', day(35))")
        act("tab('journal')")
        equal(act("return [$('main .empty') !== null, $('.month')]"), [True, None])
        act("press('Agenda', 'main')")
        # Late: on today, and nowhere else.
        equal(act("return [marks(0), titles(), names(), cell(0).getAttribute('aria-current'), cell(0).getAttribute('aria-label').endsWith('2 en retard')]"), [['mark-late'], ['En retard'], ['Tailler', 'Peindre'], 'date', True])
        act("goTo(-60)")
        equal(act("return [marks(0 - 60), $('main .help').textContent]"), [[], 'Rien ce jour-là.'])
        # A problem is on the day it was noticed, and on today while it is open.
        act("tab('tasks'); press('Signaler un problème', 'main'); fill('name', 'Fissure'); fill('since', day(-3)); press('Enregistrer'); tab('journal'); goTo(-3)")
        equal(act("return [marks(-3), titles(), $('main .problem small').textContent.includes('depuis 3')]"), [['mark-noticed'], ['Constaté ce jour-là'], True])
        act("press(\"Revenir à aujourd'hui\", 'main')")
        equal(act("return [marks(0), titles()]"), [['mark-late', 'mark-problems'], ['En retard', 'Problèmes']])
        act("$('main .problem .done').click(); press('C\\'est résolu')")
        equal(act("return [marks(0), titles()]"), [['mark-late', 'mark-over'], ['En retard', 'Déjà fait']])
        act("goTo(-3)")
        equal(act("return [marks(-3), titles()]"), [['mark-noticed'], ['Constaté ce jour-là']])
        act("tab('journal'); press('Fissure', 'main'); press('Supprimer'); press('Supprimer')")
        # Today follows the clock: the next day, it is another one.
        act("press(\"Revenir à aujourd'hui\", 'main'); cell(0).click()")
        equal(act("const real = Date; const next = real.now() + 86400000; window.Date = class extends real { constructor(...args) { super(...(args.length ? args : [next])); } }; document.dispatchEvent(new Event('visibilitychange')); const found = [$('.day[aria-current]').getAttribute('aria-pressed'), titles()]; window.Date = real; document.dispatchEvent(new Event('visibilitychange')); return found"), ['true', ['En retard']])
        # Later, and what is only expected cannot be marked as done.
        act("goTo(35)")
        equal(act("return [marks(35), names(), $('main .done') !== null]"), [['mark-todo'], ['Semer'], True])
        act("goTo(40)")
        equal(act("return [marks(40), titles(), names(), $('main .done')]"), [['mark-expected'], ['Prévu'], ['Tailler'], None])
        # With the keyboard, over the end of a month too.
        act("goTo(40); cell(40).focus(); for (let i = 0; i < 40; i++) document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }))")
        equal(act("return [document.activeElement === cell(0), cell(0).getAttribute('aria-pressed'), document.querySelectorAll('.day[tabindex=\"0\"]').length]"), [True, 'true', 1])
        # Another month with a finger that goes to one side: to the left for the next one. Neither what scrolls nor what is short changes it.
        swipe = "const swipe = (right, down, pointerType = 'touch') => { const on = $('.month'); const { left, top } = on.getBoundingClientRect(); const send = (type, x, y) => on.dispatchEvent(new PointerEvent(type, { bubbles: true, isPrimary: true, pointerId: 5, pointerType, clientX: left + 150 + x, clientY: top + 80 + y })); send('pointerdown', 0, 0); send('pointerup', right, down); return $('.months h2').textContent; };"
        equal(act(swipe + "const first = $('.months h2').textContent; $('[data-key=agenda-after]').click(); const next = $('.months h2').textContent; $('[data-key=agenda-before]').click(); return [next !== first, swipe(-90, 20) === next, swipe(90, -20) === first, swipe(-30, 0) === first, swipe(-90, 80) === first, swipe(-90, 0, 'mouse') === first]"), [True] * 6)
        # Once the page is zoomed in, the finger moves it.
        equal(act(swipe + "const first = $('.months h2').textContent; Object.defineProperty(visualViewport, 'scale', { value: 2, configurable: true }); visualViewport.dispatchEvent(new Event('resize')); const kept = [swipe(-90, 0) === first, getComputedStyle($('.pages')).touchAction]; delete visualViewport.scale; visualViewport.dispatchEvent(new Event('resize')); return [...kept, getComputedStyle($('.pages')).touchAction]"), [True, 'auto', 'pan-y pinch-zoom'])
        act("goTo(0)")
        # Given up this time: no longer late, in the journal, and back the next time. It can be undone.
        act("press('Tailler', 'main'); press('Abandonner cette fois')")
        equal(act("return [titles(), names(), document.querySelector('main .group:last-of-type small').textContent]"), [['En retard', 'Déjà fait'], ['Peindre', 'Tailler'], 'Abandonnée'])
        act("press('Annuler', '#toast')")
        equal(act("return names()"), ['Tailler', 'Peindre'])
        act("press('Tailler', 'main'); press('Abandonner cette fois'); press('Peindre', 'main'); press('Abandonner cette fois')")
        equal(act("return [marks(0), titles(), data().entries.filter((x) => !x.deletedAt).map((x) => x.skipped)]"), [['mark-over'], ['Déjà fait'], [True, True]])
        equal(act("const mark = cell(0).querySelector('i').getBoundingClientRect(); const box = cell(0).getBoundingClientRect(); return mark.width > 0 && mark.left > box.left && mark.right < box.right && mark.bottom < box.bottom"), True)
        act("goTo(40)")
        equal(act("return [marks(40), $('main .done') !== null]"), [['mark-todo'], True])
        act("press('Tailler', 'main')")
        equal(act("return $('dialog').textContent.includes('Abandonner')"), False)  # it is not to do yet
        act("press('Fermer'); press(\"Revenir à aujourd'hui\", 'main'); press('Journal', 'main')")
        equal(act("return [$('.month'), names().sort()]"), [None, ['Peindre', 'Tailler']])
    finally:
        site.close()


def seasons(browser):
    site = static(ROOT / 'app')
    page, url = Page(browser), f'http://localhost:{site.port}/'
    month, year = time.localtime().tm_mon, time.localtime().tm_year
    groups = "return [...document.querySelectorAll('main .section')].map((s) => s.textContent)"
    try:
        page.open(url)
        page.js(f"$('#add').click(); fill('name', 'Tailler les rosiers'); fill('unit', 'season'); fill('from', '{month}'); fill('to', '{month}')")
        equal(page.js("return [$('dialog [name=due]').closest('label').hidden, $('dialog [name=every]').closest('label').hidden, $('dialog [name=from]').closest('.pair').hidden]"), [True, True, False])
        page.js("press('Enregistrer')")
        equal([page.js(groups), page.js("return $('main .mark').textContent.startsWith(\"jusqu'au \")")], [['À faire maintenant'], True])
        # Planned on the day chosen in the agenda, where it is then, and no longer planned.
        tomorrow = "const next = new Date(); next.setDate(next.getDate() + 1); const day = [next.getFullYear(), String(next.getMonth() + 1).padStart(2, '0'), String(next.getDate()).padStart(2, '0')].join('-'); const cell = () => $(`[data-key=day-${day}]`); "
        page.js(tomorrow + "tab('journal'); press('Agenda', 'main'); $('.day[aria-current]').focus(); $('.month').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })); tab('tasks'); press('Tailler les rosiers', 'main')")
        equal(page.js("return [...document.querySelectorAll('dialog .tools button')].map((b) => b.textContent)"), ['Modifier', 'Supprimer'])
        page.js("press('Planifier')")
        equal(page.js(tomorrow + "return [$('dialog [name=due]').value === day, [...document.querySelectorAll('dialog button')].map((b) => b.textContent)]"), [True, ['Annuler', 'Enregistrer']])
        # The page of the task comes back, with its new day.
        equal(page.js("press('Enregistrer'); const { textContent } = $('dialog h2'); press('Fermer'); tab('journal'); return textContent"), 'Tailler les rosiers')
        equal(page.js(tomorrow + "return [cell().getAttribute('aria-pressed'), cell().querySelector('i').className, names()]"), ['true', 'mark-todo', ['Tailler les rosiers']])
        page.js("press('Tailler les rosiers', 'main'); press('Planifier'); press('Ne plus planifier'); press('Fermer'); tab('tasks')")
        equal(page.js("return $('main .mark').textContent.startsWith(\"jusqu'au \")"), True)
        page.js("$('main .done').click(); press(\"C'est fait\")")
        equal([page.js(groups), page.js("return $('main .task .mark').ariaLabel.includes('à partir du')")], [['Plus tard (1)'], True])
        page.js("press('Tailler les rosiers', 'main')")
        equal(page.js(f"return $('dialog').textContent.includes('Chaque année, en ') && $('dialog').textContent.includes('{year + 1}')"), True)
        page.js("press('Modifier'); fill('unit', ''); press('Enregistrer'); tab('tasks')")
        equal(page.js('return names()'), [])  # to do once: it is over

        # Every week, but only in some months: this one, then the next one. Every year, the season tells it instead.
        following = month % 12 + 1
        page.js("$('#add').click(); fill('name', 'Vider les skimmers'); fill('unit', 'year')")
        hidden = "const hidden = (name) => $(`dialog [name=${name}]`).closest('.pair, .row').hidden; "
        equal(page.js(hidden + "const yearly = hidden('limited'); fill('unit', 'week'); const weekly = [hidden('limited'), hidden('from')]; $('dialog [name=limited]').click(); return [yearly, ...weekly, hidden('from'), $('dialog [name=due]').closest('label').hidden]"), [True, False, True, False, False])
        page.js(f"fill('from', '{month}'); fill('to', '{month}'); press('Enregistrer')")
        equal([page.js(groups), page.js("press('Vider les skimmers', 'main'); return $('dialog').textContent.includes('Toutes les semaines, en ')")], [['À faire maintenant'], True])
        page.js(f"press('Modifier'); fill('from', '{following}'); fill('to', '{following}'); press('Enregistrer')")
        equal([page.js(groups)[0] in ('À venir (1)', 'Plus tard (1)'), page.js("return Boolean($('main .task .mark').textContent)")], [True, True])
        page.js("press('Vider les skimmers', 'main'); press('Modifier')")
        equal(page.js("return [$('dialog [name=limited]').checked, $('dialog [name=from]').value]"), [True, str(following)])
        page.js("$('dialog [name=limited]').click(); press('Enregistrer')")
        equal(page.js(groups), ['À faire maintenant'])
    finally:
        site.close()


def durations(browser):
    """How long the tasks take: about, for those of the app, or as the person says."""
    site = static(ROOT / 'app')
    page, url = Page(browser), f'http://localhost:{site.port}/'
    tools = "const task = () => JSON.parse(localStorage['garden-home']).tasks[0]; const detail = () => $('main .task small')?.textContent.replaceAll('\u00a0', ' ') ?? ''; "
    act = lambda script: page.js(tools + script)  # noqa: E731
    try:
        page.open(url)
        act("press('Choisir parmi les tâches courantes', 'main'); $('dialog [name=mow]').click(); press('Enregistrer')")
        equal(act("return [detail().endsWith('environ 1 h'), 'duration' in task()]"), [True, False])
        act("press('Tondre la pelouse', 'main'); press('Modifier')")
        equal(act("return [$('dialog [name=duration]').value, $('dialog [name=duration]').placeholder]"), ['', 'environ 60'])
        act("fill('duration', '95'); press('Enregistrer')")
        equal(act("return [detail().endsWith('1 h 35') && !detail().includes('environ'), task().duration]"), [True, 95])
        # Erased, it is again the one of the app.
        act("press('Tondre la pelouse', 'main'); press('Modifier'); fill('duration', ''); press('Enregistrer')")
        equal(act("return [detail().endsWith('environ 1 h'), 'duration' in task()]"), [True, False])
        # One of a newer version can be longer: the task can still be changed.
        page.js("const home = JSON.parse(localStorage['garden-home']); home.tasks[0].duration = 8000; localStorage['garden-home'] = JSON.stringify(home); dispatchEvent(new StorageEvent('storage', { key: 'garden-home' }))")
        act("press('Tondre la pelouse', 'main'); press('Modifier'); fill('name', 'Tondre'); press('Enregistrer')")
        equal(act("return [$('dialog').open, task().name, task().duration]"), [False, 'Tondre', 8000])
        # For a group, about the time of each of its items.
        page.js("const home = JSON.parse(localStorage['garden-home']); const updatedAt = '2099-01-01T00:00:00.000Z'; const item = (id, more) => ({ id, areaId: 'garden', name: id, place: '', notes: '', updatedAt, ...more }); home.items.push(item('g', { gathers: true }), item('a', { groupId: 'g', heldIn: 'garden' }), item('b', { groupId: 'g', heldIn: 'garden' }), item('c', { groupId: 'g', heldIn: 'garden' })); Object.assign(home.tasks[0], { name: 'Tailler les rosiers', itemId: 'g', updatedAt }); delete home.tasks[0].duration; localStorage['garden-home'] = JSON.stringify(home); dispatchEvent(new StorageEvent('storage', { key: 'garden-home' }))")
        equal(act("return detail().endsWith('environ 1 h 30')"), True)
    finally:
        site.close()


def slots(browser):
    """Some time to work: what fits in it, today or on another day, and undoing it."""
    site = static(ROOT / 'app')
    page, url = Page(browser), f'http://localhost:{site.port}/'
    tools = "const data = () => JSON.parse(localStorage['garden-home']); const lines = () => [...document.querySelectorAll('dialog label.row')].map((x) => [x.querySelector('.name').textContent, x.querySelector('input').checked]); const total = () => $('dialog [role=status]').textContent.replaceAll('\u00a0', ' '); const dues = () => data().tasks.map((x) => x.due); "
    act = lambda script: page.js(tools + script)  # noqa: E731
    try:
        page.open(url)
        act("press('Choisir parmi les tâches courantes', 'main'); $('dialog [name=mow]').click(); $('dialog [name=weed]').click(); press('Enregistrer')")
        act("const home = data(); for (const task of home.tasks) delete task.months; localStorage['garden-home'] = JSON.stringify(home); dispatchEvent(new StorageEvent('storage', { key: 'garden-home' }))")  # to do whatever the month of the test
        for name, duration in (('Balayer', '20'), ('Appeler', '')):
            act(f"tab('tasks'); $('#add').click(); fill('name', '{name}'); fill('duration', '{duration}'); press('Enregistrer')")
        act("tab('tasks'); press('Planifier un créneau', 'main'); fill('minutes', '90'); press('Proposer')")
        equal(act("return [...document.querySelectorAll('dialog label.row .mark')].map((m) => m.textContent.replaceAll('\u00a0', ' '))"), ['20 min', 'environ 1 h', 'environ 1 h'])
        equal(act("return [lines(), total()]"), [[['Balayer', True], ['Désherber', True], ['Tondre la pelouse', False], ['Appeler', False]], '1 h 20 sur 1 h 30'])
        act("document.querySelectorAll('dialog label.row input')[2].click()")
        equal(act("return total()"), '2 h 20 sur 1 h 30 · 50 min de trop')
        act("for (const box of document.querySelectorAll('dialog label.row input')) if (box.checked) box.click(); press('Planifier')")
        equal(act("return [$('dialog').open, $('dialog #toast').textContent]"), [True, 'Choisissez au moins une tâche.'])
        act("for (const box of [...document.querySelectorAll('dialog label.row input')].slice(0, 2)) box.click(); press('Planifier')")
        # For another day, what is to do today says it.
        marks = lambda day: act(f"$('dialog').close(); tab('tasks'); press('Planifier un créneau', 'main'); {day} press('Proposer'); return [...document.querySelectorAll('dialog label.row .mark')].filter((m) => m.textContent === \"Aujourd'hui\").length")  # noqa: E731
        equal([marks(''), marks("const next = new Date(); next.setDate(next.getDate() + 2); fill('day', [next.getFullYear(), String(next.getMonth() + 1).padStart(2, '0'), String(next.getDate()).padStart(2, '0')].join('-'));")], [0, 2])
        act("$('dialog').close()")
        act("press('Planifier un créneau', 'main'); fill('minutes', '90'); press('Proposer'); press('Planifier')")
        # Today: ticked one after another.
        equal(act("return [$('dialog h2').textContent, document.querySelectorAll('dialog .task').length, $('dialog hgroup p').textContent.replaceAll('\u00a0', ' ')]"), ['Créneau du jour', 2, 'Reste 1 h 20'])
        # Cancelling comes back to the list.
        act("$('dialog .task .done').click(); press('Annuler')")
        equal(act("return [document.querySelectorAll('dialog .task').length, data().entries.length]"), [2, 0])
        act("$('dialog .task .done').click(); press(\"C'est fait\")")
        equal(act("return [document.querySelectorAll('dialog .task').length, $('dialog hgroup p').textContent.replaceAll('\u00a0', ' '), data().entries.length]"), [1, 'Reste 1 h', 1])
        act("$('dialog .task .done').click(); press(\"C'est fait\")")
        equal(act("return [document.querySelectorAll('dialog .task').length, $('dialog hgroup p').textContent.replaceAll('\u00a0', ' ')]"), [0, 'Tout est fait, bravo !'])
        # Another day: it opens in the agenda. Undone, the dates are back.
        act("press('Fermer'); const home = data(); home.areas.push({ ...home.areas[0], id: 'house', name: 'Maison' }); localStorage['garden-home'] = JSON.stringify(home); dispatchEvent(new StorageEvent('storage', { key: 'garden-home' })); tab('tasks'); press('Filtrer', 'main'); fill('area', 'house'); press('Appliquer')")
        act("window.before = JSON.stringify(dues()); press('Planifier un créneau', 'main'); fill('areaId', ''); fill('day', '2098-03-01'); press('Proposer'); press('Planifier')")
        equal(act("return [document.body.dataset.view, dues().includes('2098-03-01'), $('main .day[aria-pressed=true]').getAttribute('aria-label').includes('2098')]"), ['journal', True, True])
        # The area that was shown does not hide them.
        equal(act("return document.querySelectorAll('main .task').length > 0"), True)
        act("press('Annuler', '#toast')")
        equal(act("return JSON.stringify(dues()) === window.before"), True)
    finally:
        site.close()


def templates(browser):
    site = static(ROOT / 'app')
    page, url = Page(browser), f'http://localhost:{site.port}/'
    try:
        page.open(url)
        page.js("press('Choisir parmi les tâches courantes', 'main'); press('Enregistrer')")
        equal(page.js("return [$('dialog').open, $('dialog #toast').textContent]"), [True, 'Choisissez au moins une tâche.'])
        page.js("$('dialog [name=mow]').click(); $('dialog [name=scarify]').click(); press('Enregistrer'); tab('items'); tab('tasks')")
        equal(page.js("return JSON.parse(localStorage.getItem('garden-home')).tasks.map((x) => [x.name, x.repeat?.unit ?? null, x.season?.from ?? null])"), [['Tondre la pelouse', 'week', None], ['Scarifier la pelouse', None, 3]])
        # What the area already has is not proposed twice.
        page.js("tab('settings'); press('Tâches courantes', 'main')")
        equal(page.js("return [$('dialog [name=mow]').disabled, $('dialog [name=leaves]').disabled]"), [True, False])
        page.js("$('dialog [name=leaves]').click(); press('Enregistrer')")
        equal(page.js("return JSON.parse(localStorage.getItem('garden-home')).tasks.length"), 3)
    finally:
        site.close()


def guide(browser):
    """The maintenance guide: found from the name of a new item, or proposed on the page of one that exists."""
    site = static(ROOT / 'app')
    page, url = Page(browser), f'http://localhost:{site.port}/'
    name = "const type = (text) => { const f = $('dialog [name=name]'); f.value = text; f.dispatchEvent(new Event('input', { bubbles: true })); }; const data = () => JSON.parse(localStorage['garden-home']); const chosen = () => [$('dialog [name=guide]').value, $('dialog [name=icon]:checked').value, document.querySelectorAll('dialog [name^=care-]').length]; "
    act = lambda script: page.js(name + script)  # noqa: E731
    try:
        page.open(url)
        act("tab('items'); $('#add').click()")
        equal(act("return [chosen(), document.querySelectorAll('dialog .help:not([hidden])').length]"), [['', '', 0], 0])
        # It follows the name, and the icon follows it.
        equal(act("type('Détecteur du couloir'); const one = chosen(); type('Laurier-rose'); return [one, chosen(), $('dialog .help:not([hidden])').textContent.includes('toxique')]"), [['smokeDetector', 'alarm', 2], ['oleander', 'flower', 2], True])
        # One task is left out.
        act("$('dialog [name=care-oleanderProtect]').click(); press('Enregistrer')")
        equal(act("const { items: [item], tasks } = data(); return [item.guide, item.icon, tasks.map((x) => [x.name, x.itemId === item.id, x.season.from, x.notes.includes('gants')])]"), ['oleander', 'flower', [['Tailler le laurier rose, après les fortes gelées', True, 3, True]]])
        # What the person chose stays, whatever is typed next. Without any entry, nothing is added.
        act("$('#add').click(); type('Rosier'); fill('guide', ''); type('Rosier rouge'); press('Enregistrer')")
        equal(act("const { items, tasks } = data(); return ['guide' in items[1], 'icon' in items[1], tasks.length]"), [False, False, 1])
        # Later, from its page. What it already has is not proposed twice.
        act("press('Rosier rouge', 'main'); press('Proposer des tâches')")
        equal(act("return [$('dialog [name=guide]').value, document.querySelectorAll('dialog [name^=care-]:checked').length]"), ['rose', 3])
        act("press('Enregistrer'); press('Laurier-rose', 'main'); press('Proposer des tâches')")
        equal(act("return [data().tasks.length, data().items[1].guide, [...document.querySelectorAll('dialog [name^=care-]')].map((x) => x.disabled)]"), [4, 'rose', [True, False]])
        act("press('Enregistrer')")
        equal(act("return data().tasks.length"), 5)
        # What was unticked stays so while the name goes on, and a task of the whole area is not added twice.
        act("$('#add').click(); type('Glycine'); $('dialog [name=care-wisteriaSummer]').click(); type('Glycine du mur')")
        equal(act("return ['wisteriaSummer', 'wisteriaWinter'].map((id) => $(`dialog [name=care-${id}]`).checked)"), [False, True])
        act("press('Annuler'); tab('tasks'); $('#add').click(); fill('name', 'Tailler la lavande'); press('Enregistrer'); tab('items'); $('#add').click(); type('Lavande')")
        equal(act("return $('dialog [name=care-lavender]').checked"), False)
        act("press('Annuler')")
        # An entry of a newer version stays, and so does what another device changed since the page was opened.
        page.js("const home = JSON.parse(localStorage['garden-home']); home.items[0].guide = 'robot'; localStorage['garden-home'] = JSON.stringify(home); dispatchEvent(new StorageEvent('storage', { key: 'garden-home' }))")
        act("press('Laurier-rose', 'main'); press('Proposer des tâches')")
        page.js("const home = JSON.parse(localStorage['garden-home']); home.items[0].notes = 'Changed elsewhere'; localStorage['garden-home'] = JSON.stringify(home); dispatchEvent(new StorageEvent('storage', { key: 'garden-home' }))")
        act("press('Enregistrer')")
        equal(act("const [item] = data().items; return [item.guide, item.notes]"), ['robot', 'Changed elsewhere'])
        # The list: sections, a search that also knows the other names, and what was typed in the form stays.
        opener = "$('dialog .opener')"
        act("$('#add').click(); type('Coin du fond'); fill('notes', 'Au rez-de-chaussée')")
        equal(act(f"const one = $('dialog .found').childNodes.length; {opener}.click(); return [one, {opener}.getAttribute('aria-expanded'), [...document.querySelectorAll('.found h3')].map((h) => h.textContent).slice(0, 2), document.querySelectorAll('.found .row').length, $('.found .row[aria-pressed=true]').textContent]"), [0, 'true', ['Salle de bain', 'Cuisine et linge'], 116, 'Aucune'])
        browser.type('dialog .panel .search', 'wc')
        equal(act("return [...document.querySelectorAll('.found .name')].map((n) => n.textContent)"), ['Toilettes'])
        act("const s = $('dialog .panel .search'); s.value = 'zzz'; s.dispatchEvent(new Event('input')); s.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))")
        equal(act("return [$('.found').textContent, $('dialog').open]"), ['Aucune fiche trouvée.', True])
        act("const s = $('dialog .panel .search'); s.value = 'salle de bain'; s.dispatchEvent(new Event('input'))")
        equal(act("return [...document.querySelectorAll('.found .name')].map((n) => n.textContent)"), ['Baignoire', 'Brosse à dents', 'Douche', 'Lavabo', 'Serviettes de bain', 'Toilettes'])
        act("press('Douche')")
        equal(act(f"return [chosen(), $('dialog .panel').hidden, {opener}.textContent, document.activeElement === {opener}, $('dialog [name=name]').value, $('dialog [name=notes]').value]"), [['shower', 'shower', 3], True, "Fiche d'entretienDouche", True, 'Coin du fond', 'Au rez-de-chaussée'])
        # The name no longer changes it. With Enter, the first one found is chosen, and the form is not saved.
        act(f"type('Rosier'); {opener}.click(); const s = $('dialog .panel .search'); s.value = 'four'; s.dispatchEvent(new Event('input')); s.dispatchEvent(new KeyboardEvent('keydown', {{ key: 'Enter', bubbles: true, cancelable: true }}))")
        equal(act("return [chosen()[0], $('dialog').open]"), ['oven', True])
        act("press('Annuler')")
        # A detector is not to replace on the first day.
        act("$('#add').click(); type('Détecteur'); press('Enregistrer')")
        equal(act("const year = (task) => task.due && Number(task.due.slice(0, 4)) - new Date().getFullYear(); return data().tasks.slice(-2).map(year)"), [None, 10])
    finally:
        site.close()


def guide_tab(browser):
    """The entries of the guide: read, changed, given back as they were, and added."""
    site = static(ROOT / 'app')
    page, url = Page(browser), f'http://localhost:{site.port}/'
    tools = "const type = (text) => { const f = $('dialog [name=name]'); f.value = text; f.dispatchEvent(new Event('input', { bubbles: true })); }; const data = () => JSON.parse(localStorage['garden-home']); const search = (text) => { const s = $('main .search'); s.value = text; s.dispatchEvent(new Event('input')); }; const rows = (at) => [...document.querySelectorAll(`${at} .row`)].map((r) => [r.querySelector('.name').textContent, r.querySelector('small')?.textContent ?? '']); "
    act = lambda script: page.js(tools + script)  # noqa: E731
    try:
        page.open(url)
        act("tab('items'); $('#add').click(); type('Lit'); press('Enregistrer'); $('#add').click(); type('Lit du haut'); press('Enregistrer'); tab('guide')")
        mine = "const mine = (name) => { const { items, tasks } = data(); const { id } = items.find((x) => x.name === name); return tasks.filter((x) => x.itemId === id && !x.deletedAt).map((x) => [x.name, x.repeat?.every ?? null]); }; "
        kept = act(mine + "return mine('Lit du haut')")
        equal(act("return [document.querySelectorAll('main .row').length, document.querySelectorAll('main .row.changed').length, $('main .section').textContent]"), [116, 0, 'Salle de bain'])
        # The search keeps the focus while typing.
        browser.type('main .search', 'wc')
        equal(act("return [rows('main').map(([name]) => name), document.activeElement === $('main .search')]"), [['Toilettes'], True])

        # A task leads to its entry, and to the usual tasks of the garden. What the name of an entry already tells is not said again.
        act("search('feuilles mortes')")
        equal(act("return rows('main')"), [['Gazon', 'Ramasser les feuilles mortes · 4 tâches'], ['Tâches courantes', 'Ramasser les feuilles mortes']])
        act("press('Tâches courantes', 'main')")
        equal(act("return $('dialog [name=leaves]').checked"), False)
        act("press('Annuler'); press('Gazon', 'main'); press('Ajouter un élément')")
        equal(act("return [$('dialog [name=name]').value, $('dialog [name=guide]').value, $('dialog [name=care-lawnLeaves]').checked]"), ['Gazon', 'lawn', True])
        act("press('Annuler')")

        # An entry of the app, with the items that have it. Its name cannot be changed.
        act("search('matelas'); press('Lit', 'main')")
        equal(act("return [rows('dialog').slice(-3, -1), $('dialog').textContent.includes('Revenir'), $('dialog').textContent.includes('Supprimer')]"), [[['Lit', 'Suit la fiche · Jardin'], ['Lit du haut', 'Suit la fiche · Jardin']], False, False])
        act("press('Modifier')")
        equal(act("return $('dialog [name=name]') === null"), True)
        # Saved as it was, it is not a changed one.
        act("press('Enregistrer')")
        equal(act("return [data().guides ?? [], $('dialog').textContent.includes('Revenir')]"), [[], False])
        act("press('Modifier'); fill('every-0', '2'); press('Ajouter une tâche'); fill('task-6', 'Resserrer les vis'); fill('unit-6', 'season'); [...document.querySelectorAll('dialog .card-task')][5].querySelector('.danger-text').click(); press('Enregistrer')")
        # The items that have it are listed, with what changes. The one that is unticked keeps its tasks.
        equal(act("return [...document.querySelectorAll('dialog label.row')].map((r) => [r.querySelector('.name').textContent, r.querySelector('small').textContent, r.querySelector('input').checked])"),
              [[name, 'Changer les draps et les taies\u00a0: Toutes les 2 semaines · Tourner le matelas\u00a0: retirée · Resserrer les vis\u00a0: Chaque année, de mars à avril', True] for name in ('Lit', 'Lit du haut')])
        act("document.querySelectorAll('dialog label.row input')[1].click(); press('Enregistrer')")
        equal(act(mine + "const one = mine('Lit'); return [one[0], one.at(-1), one.length, mine('Lit du haut')]"), [['Changer les draps et les taies', 2], ['Resserrer les vis', None], 6, kept])
        equal(act("return rows('dialog').slice(-4)"), [['Lit', 'Suit la fiche · Jardin'], ['Lit du haut', 'Tâches différentes de la fiche · Jardin'], ['Ajouter un élément', ''], ['Mettre mes tâches à niveau', '1 tâche différente de sa fiche, peut-être par choix']])
        equal(act("const all = rows('dialog'); return [$('dialog').textContent.includes('Modifiée'), all.length, all[0][1], all[1][1].includes('modifiée'), all[5]]"), [True, 10, 'Toutes les 2 semaines · modifiée', False, ['Resserrer les vis', 'Chaque année, de mars à avril · ajoutée']])
        act("press('Fermer')")
        equal(act("return [rows('main')[1], document.querySelectorAll('main .row.changed').length, $('main .search').value]"), [['Lit', 'Modifiée · 6 tâches · 2 éléments'], 1, 'matelas'])
        # The next tasks proposed follow the entry too.
        act("tab('items'); $('#add').click(); type('Lit bébé')")
        equal(act("const all = [...document.querySelectorAll('dialog [name^=care-]')].map((x) => x.closest('label').textContent); return [all.length, all.some((x) => x.includes('Resserrer les vis'))]"), [6, True])
        act("press('Annuler'); tab('guide'); search('matelas'); press('Lit', 'main'); press(\"Revenir à la fiche d'origine\"); press(\"Revenir à la fiche d'origine\")")
        # The item that had followed can go back too. The other one has nothing to change.
        equal(act("return [...document.querySelectorAll('dialog label.row .name')].map((n) => n.textContent)"), ['Lit'])
        act("press('Enregistrer')")
        equal(act(mine + "return mine('Lit').sort().join() === mine('Lit du haut').sort().join()"), True)
        equal(act("return [$('dialog').textContent.includes('Modifiée'), rows('dialog')[0][1]]"), [False, 'Toutes les semaines'])
        act("press('Fermer')")

        # What is repeated in some months tells them, and they can be changed, then taken off.
        act("search('piscine'); press('Piscine', 'main')")
        skimmers = "const skimmers = () => rows('dialog').find(([name]) => name.includes('skimmers'))[1]; "
        equal(act(skimmers + "return skimmers()"), 'Toutes les semaines, de mai à octobre')
        act("press('Modifier'); press('Enregistrer')")
        equal(act("return (data().guides ?? []).filter((g) => !g.deletedAt).length"), 0)
        act("press('Modifier'); fill('from-3', '6'); press('Enregistrer')")
        equal(act(skimmers + "return [skimmers(), data().guides.find((g) => g.id === 'pool').periods]"), ['Toutes les semaines, de juin à octobre · modifiée', {'poolSkimmers': {'from': 6, 'to': 10}}])
        act("press('Ajouter un élément'); press('Enregistrer')")
        equal(act("return ['skimmers', 'sécurité'].map((word) => data().tasks.find((x) => x.name.includes(word)).months ?? null)"), [{'from': 6, 'to': 10}, None])
        act("tab('guide'); search('piscine'); press('Piscine', 'main'); press('Modifier'); $('dialog [name=limited-3]').click(); press('Enregistrer')")
        equal(act("return $('dialog label.row small').textContent.split('\u00a0: ')[1]"), 'Toutes les semaines')
        act("press('Annuler'); press('Piscine', 'main'); press(\"Revenir à la fiche d'origine\"); press(\"Revenir à la fiche d'origine\")")
        act("$('dialog').close(); const home = data(); home.items.pop(); home.tasks = home.tasks.filter((x) => home.items.some((i) => i.id === x.itemId)); localStorage['garden-home'] = JSON.stringify(home); dispatchEvent(new StorageEvent('storage', { key: 'garden-home' }))")

        # One of the person, found by its other names and proposed for a new item, in both screens.
        act("search(''); $('#add').click(); fill('name', 'Robot de tonte'); fill('words', 'tondeuse automatique, robot'); fill('section', 'outdoors'); fill('task-0', 'Changer les lames'); fill('unit-0', 'month'); fill('every-0', '3'); fill('note', 'Couper le courant avant.'); press('Enregistrer')")
        equal(act("return [$('dialog h2').textContent, rows('dialog'), $('dialog').textContent.includes('Couper le courant')]"), ['Robot de tonte', [['Changer les lames', 'Tous les 3 mois'], ['Ajouter un élément', '']], True])
        page.open(url)
        act("tab('guide'); search('tondeuse automatique')")
        equal(act("return rows('main')"), [['Robot de tonte', 'Ajoutée · 1 tâche']])
        act("tab('items'); $('#add').click(); type('Robot du fond')")
        equal(act("return [$('dialog .opener').textContent.includes('Robot de tonte'), document.querySelectorAll('dialog [name^=care-]').length]"), [True, 1])
        act("press('Enregistrer')")
        equal(act("const { guides, items, tasks } = data(); return [guides.find((g) => g.name).id === items.at(-1).guide, tasks.at(-1).name, tasks.at(-1).repeat]"), [True, 'Changer les lames', {'every': 3, 'unit': 'month'}])
        # Added from its page, an item has the entry, even if its name is the one of a usual room.
        act("tab('guide'); search(''); $('#add').click(); fill('name', 'Sauna'); fill('task-0', 'Aérer'); press('Enregistrer'); press('Ajouter un élément')")
        equal(act("return [$('dialog [name=holds]').checked, $('dialog .opener').textContent.includes('Sauna'), document.querySelectorAll('dialog [name^=care-]:checked').length]"), [False, True, 1])
        act("press('Annuler')")
        # Once deleted, the item and its task stay.
        act("tab('guide'); search('tondeuse automatique'); press('Robot de tonte', 'main'); press('Supprimer'); press('Supprimer')")
        equal(act("search('tondeuse automatique'); return [rows('main').length, data().items.length, data().tasks.at(-1).name]"), [0, 3, 'Changer les lames'])
    finally:
        site.close()


def task_updates(browser):
    """The tasks that an older version proposed: listed in the guide, updated all at once, undone, and those that the person changed left alone."""
    site = static(ROOT / 'app')
    page, url = Page(browser), f'http://localhost:{site.port}/'
    tools = "const data = () => JSON.parse(localStorage['garden-home']); const lines = () => [...document.querySelectorAll('dialog label.row')].map((r) => [r.querySelector('.name').textContent, [...r.querySelectorAll('small, .compared > span')].map((x) => x.textContent), r.querySelector('input').checked]); const entry = (root) => [...document.querySelectorAll(root + ' .row')].find((r) => r.querySelector('.name')?.textContent === 'Mettre mes tâches à niveau')?.querySelector('small').textContent; "
    act = lambda script: page.js(tools + script)  # noqa: E731
    try:
        page.open(url)
        act("tab('items'); $('#add').click(); fill('name', 'Piscine'); $('dialog [name=name]').dispatchEvent(new Event('input', { bubbles: true })); press('Enregistrer'); tab('guide')")
        equal(act("return entry('main') ?? null"), None)  # as the guide proposes them
        act("""const home = data(); const week = home.tasks.filter((x) => x.months);
          for (const task of week) delete task.months;
          week[2].repeat.every = 2;
          home.tasks.push({ ...week[0], id: 'mow', itemId: null, name: 'Tondre la pelouse', repeat: { every: 2, unit: 'week' } });
          localStorage['garden-home'] = JSON.stringify(home); dispatchEvent(new StorageEvent('storage', { key: 'garden-home' }))""")
        equal(act("return entry('main')"), '3 tâches ne suivent plus leur fiche')
        act("press('Mettre mes tâches à niveau', 'main')")
        equal(act("return lines().map(([name, detail, checked]) => [name.split(' ')[0], ...detail, checked])"), [
            ['Tondre', 'Avant Toutes les 2 semaines', 'Après Toutes les 2 semaines, de mars à octobre', True],
            ['Mesurer', 'Piscine', 'Avant Toutes les semaines', 'Après Toutes les semaines, de mai à octobre', True],
            ['Vider', 'Piscine', 'Avant Toutes les semaines', 'Après Toutes les semaines, de mai à octobre', True],
            ['Nettoyer', 'Piscine', 'Avant Toutes les 2 semaines', 'Après Toutes les semaines, de mai à octobre', False]])
        act("press('Mettre à niveau')")
        equal(act("return [$('dialog').open, $('#toast span').textContent, entry('main'), data().tasks.filter((x) => x.months).length]"), [False, '3 tâches mises à niveau.', '1 tâche différente de sa fiche, peut-être par choix', 3])
        act("press('Annuler', '#toast')")
        equal(act("return [entry('main'), data().tasks.filter((x) => x.months).length]"), ['3 tâches ne suivent plus leur fiche', 0])
        # From the page of the entry, only its items, and it comes back to this page.
        act("const s = $('main .search'); s.value = 'piscine'; s.dispatchEvent(new Event('input')); press('Piscine', 'main')")
        equal(act("return [entry('dialog'), $('dialog').textContent.includes('Tâches différentes de la fiche')]"), ['2 tâches ne suivent plus leur fiche', True])
        act("press('Mettre mes tâches à niveau'); for (const box of document.querySelectorAll('dialog label.row input')) box.checked = false; press('Mettre à niveau')")
        equal(act("return [$('dialog').open, $('#toast').textContent]"), [True, 'Choisissez au moins une tâche.'])
        act("for (const box of document.querySelectorAll('dialog label.row input')) box.checked = true; press('Mettre à niveau')")
        equal(act("return [$('dialog h2').textContent, entry('dialog') ?? null, $('dialog').textContent.includes('Suit la fiche')]"), ['Piscine', None, True])
    finally:
        site.close()


def people(browser):
    """Who a task is for, and who did it: the people, the one of this device, and a craftsman."""
    site = static(ROOT / 'app')
    page, url = Page(browser), f'http://localhost:{site.port}/'
    tools = "const data = () => JSON.parse(localStorage['garden-home']); const lines = () => [...document.querySelectorAll('main .row')].map((r) => [r.querySelector('.name').textContent, (r.querySelector('small, .who') ?? { textContent: '' }).textContent]); const who = (name) => data().people.find((p) => p.name === name)?.id; const create = (name) => { $('#add').click(); fill('name', name); }; "
    act = lambda script: page.js(tools + script)  # noqa: E731
    try:
        page.open(url)
        # Without anyone, nothing is asked.
        act("create('Avant'); window.asked = $('dialog [name=forId]'); press('Enregistrer')")
        equal(act("return [window.asked, $('[data-key=mine]'), 'people' in data()]"), [None, None, False])
        act("tab('settings'); $('main [data-view=people]').click(); press('Ajouter une personne', 'main'); fill('name', 'Alice')")
        # The first one is most likely the person who is typing.
        equal(act("const { checked } = $('dialog [name=me]'); press('Enregistrer'); return [checked, lines(), localStorage['garden-home-person'] === who('Alice')]"), [True, [['Alice', "C'est moi, sur cet appareil"]], True])
        # When the device has no room left to tell who uses it, saving again does not add the person twice.
        act("press('Alice', 'main'); $('dialog [name=me]').click(); press('Enregistrer'); press('Ajouter une personne', 'main'); fill('name', 'Zoé'); $('dialog [name=me]').checked = true; const { setItem } = Storage.prototype; Storage.prototype.setItem = function (key, value) { if (key === 'garden-home-person') throw new Error('full'); setItem.call(this, key, value); }; press('Enregistrer'); window.stayed = $('dialog').open; Storage.prototype.setItem = setItem; press('Enregistrer')")
        equal(act("return [window.stayed, lines().map(([name]) => name)]"), [True, ['Alice', 'Zoé']])
        act("press('Zoé', 'main'); press('Supprimer la personne'); press('Supprimer'); press('Alice', 'main'); $('dialog [name=me]').click(); press('Enregistrer')")
        act("press('Ajouter une personne', 'main'); fill('name', 'Bruno'); window.mine = $('dialog [name=me]').checked; press('Enregistrer'); press('Ajouter un artisan ou un réparateur', 'main'); fill('name', 'Mme Martin'); fill('trade', 'Plombier'); press('Enregistrer')")
        equal(act("return [window.mine, lines()]"), [False, [['Alice', "C'est moi, sur cet appareil"], ['Bruno', ''], ['Mme Martin', 'Plombier']]])

        # A new task is for the person who adds it, unless another one is chosen. The line tells it in both cases.
        act("tab('tasks'); create('Ranger'); window.options = [...$('dialog [name=forId]').options].map((o) => [o.textContent, o.selected]); press('Enregistrer'); create('Balayer'); fill('forId', who('Bruno')); press('Enregistrer'); create('Purger'); fill('forId', who('Mme Martin')); press('Enregistrer')")
        equal(act("return window.options"), [['Personne en particulier', False], ['Alice · vous', True], ['Bruno', False], ['Mme Martin · Plombier', False]])
        equal(act("return lines()"), [['Avant', ''], ['Balayer', 'Bruno'], ['Purger', 'Mme Martin'], ['Ranger', 'Alice']])
        act("$('[data-key=mine]').click()")
        equal(act("return [$('[data-key=mine]').ariaPressed, lines()]"), ['true', [['Ranger', 'Alice']]])
        act("$('[data-key=mine]').click(); press('Balayer', 'main')")
        # Given to someone else from its page, which then comes back, and given back.
        given = "return [$('dialog h2').textContent, [...document.querySelectorAll('dialog .group .row')].find((r) => r.textContent.startsWith('Attribuer')).querySelector('small').textContent, data().tasks.find((t) => t.name === 'Balayer').forId ?? null]"
        bruno = act("return who('Bruno')")
        equal(act(given), ['Balayer', 'Bruno', bruno])
        equal(act("press('Attribuer'); return [...document.querySelectorAll('dialog .row')].map((r) => [r.textContent, r.ariaPressed])"), [['Alice · vous', 'false'], ['Bruno', 'true'], ['Mme Martin · Plombier', 'false'], ['Personne en particulier', 'false']])
        act("press('Personne en particulier')")
        equal(act(given), ['Balayer', 'Personne en particulier', None])
        act("press('Attribuer'); press('Annuler'); press('Attribuer'); press('Bruno')")
        equal(act(given), ['Balayer', 'Bruno', bruno])
        act("press('Modifier')")
        equal(act("return $('dialog [name=forId]').selectedOptions[0].textContent"), 'Bruno')
        act("press('Annuler')")

        # Ticked here, it was done by the person of this device, or by the craftsman it is for.
        # Another person can be told before it is done.
        act("$(\"main [aria-label*='Balayer']\").click()")
        equal(act("return $('dialog [name=byId]').value === who('Alice')"), True)
        act("fill('byId', who('Bruno')); press(\"C'est fait\"); press('Annuler', '#toast')")
        equal(act("const { entries } = data(); return [entries.length, entries[0].byId === who('Bruno'), Boolean(entries[0].deletedAt)]"), [1, True, True])
        act("for (const name of ['Balayer', 'Purger']) { $(`main [aria-label*='${name}']`).click(); press(\"C'est fait\"); }")
        equal(act("return data().entries.filter((e) => !e.deletedAt).map((e) => [e.name, e.byId === who('Alice'), e.byId === who('Mme Martin')])"), [['Balayer', True, False], ['Purger', False, True]])
        act("tab('journal')")
        equal(act("return [...document.querySelectorAll('main .row')].map((r) => [r.querySelector('.name').textContent, r.querySelector('.who').textContent]).sort()"), [['Balayer', 'Alice'], ['Purger', 'Mme Martin']])
        # It can be corrected.
        act("press('Balayer', 'main'); press('Modifier'); fill('byId', who('Bruno')); press('Enregistrer')")
        equal(act("return data().entries.find((e) => !e.deletedAt).byId === who('Bruno')"), True)

        # A problem works the same way, and so does the task made from it.
        act("tab('tasks'); press('Signaler un problème', 'main'); fill('name', 'Fuite'); fill('forId', who('Mme Martin')); press('Enregistrer'); press('Fuite', 'main'); press('Créer une tâche')")
        equal(act("return $('dialog [name=forId]').selectedOptions[0].textContent"), 'Mme Martin · Plombier')
        act("press('Annuler'); $('main .problem .done').click()")
        equal(act("return [$('dialog [name=byId]').value === who('Mme Martin'), data().problems[0].solved]"), [True, None])
        act("press('C\\'est résolu')")
        equal(act("return data().problems[0].byId === who('Mme Martin')"), True)

        # Someone who is deleted stays in the journal, and nothing is for them any more.
        act("tab('tasks'); create('Peindre'); fill('forId', who('Bruno')); press('Enregistrer'); tab('settings'); $('main [data-view=people]').click(); press('Bruno', 'main'); press('Supprimer la personne'); press('Supprimer'); tab('tasks')")
        equal(act("return lines().find(([name]) => name === 'Peindre')"), ['Peindre', ''])
        act("tab('journal'); press('Balayer', 'main')")
        equal(act("return $('dialog dl').textContent.includes('Fait parBruno')"), True)
        # Who uses the device stays on it, once opened again.
        page.open(url)
        equal(act("return [$('[data-key=mine]') !== null, JSON.stringify(data()).includes('garden-home-person')]"), [True, False])
        act("tab('settings'); $('main [data-view=people]').click(); press('Alice', 'main'); $('dialog [name=me]').click(); press('Enregistrer'); tab('tasks')")
        equal(act("return [$('[data-key=mine]'), 'garden-home-person' in localStorage]"), [None, False])
    finally:
        site.close()


def filters(browser):
    """The filter of the lists: on the items, on what is to do and on the journal."""
    site = static(ROOT / 'app')
    page, url = Page(browser), f'http://localhost:{site.port}/'
    tools = "const chips = () => [...document.querySelectorAll('main [data-key^=filter-]')].map((c) => c.textContent); "
    act = lambda script: page.js(tools + script)  # noqa: E731
    try:
        page.open(url)
        act("tab('items'); $('#add').click(); fill('name', 'Haie'); press('Enregistrer')")
        page.js("""const home = JSON.parse(localStorage['garden-home']); const updatedAt = '2026-12-01T10:00:00.000Z'; const base = { updatedAt, createdAt: updatedAt, notes: '' };
          home.areas.push({ id: 'a2', name: 'Maison', icon: 'house', updatedAt });
          const put = (id, name, more = {}) => home.items.push({ ...base, id, areaId: 'garden', name, place: '', ...more });
          put('shed', 'Cabanon', { holds: true }); put('mower', 'Tondeuse', { insideId: 'shed', heldIn: 'garden', guide: 'mower' }); put('roses', 'Rosiers', { gathers: true });
          put('r1', 'Rose blanche', { groupId: 'roses', heldIn: 'garden' }); put('boiler', 'Chaudière', { areaId: 'a2', guide: 'boiler' });
          const task = (id, name, itemId, due) => home.tasks.push({ ...base, id, areaId: 'garden', itemId, name, repeat: null, season: null, due, dueFrom: null });
          task('t1', 'Vidanger', 'mower', '2026-01-01'); task('t2', 'Ratisser', null, null); task('t3', 'Tailler', 'roses', null);
          home.problems = [{ ...base, id: 'p1', areaId: 'a2', itemId: 'boiler', name: 'Fuite', action: 'repair', priority: 'normal', since: '2026-01-01', solved: null }];
          localStorage['garden-home'] = JSON.stringify(home); dispatchEvent(new StorageEvent('storage', { key: 'garden-home' }))""")
        # Only what this home has is proposed.
        act("$('[data-key=filter]').click()")
        equal(act("return [[...document.querySelectorAll('dialog select')].map((s) => [s.name, ...[...s.options].slice(1).map((o) => o.textContent)]), [...document.querySelectorAll('dialog .chip')].map((c) => c.textContent)]"),
              [[['area', 'Jardin', 'Maison'], ['room', 'Cabanon'], ['group', 'Rosiers'], ['guide', 'Chaudière', 'Tondeuse']], ['En retard', 'À faire maintenant', 'À réparer', 'À surveiller']])
        act("press('Annuler')")
        # A closed group does not hide what matches.
        act("filterBy({ group: 'Rosiers' })")
        equal(act("return [names(), chips()]"), [['Rosiers', 'Rose blanche'], ['Rosiers']])
        act("filterBy({ group: 'Tous', 'need-late': true, 'need-repair': true })")
        equal(act("return [names(), chips()]"), [['Tondeuse', 'Chaudière'], ['En retard', 'À réparer']])
        # The same filter is on what is to do. Each part is taken off with one touch.
        act("tab('tasks')")
        equal(act("return [names().sort(), chips()]"), [['Fuite', 'Vidanger'], ['En retard', 'À réparer']])
        act("$('[data-key=filter-repair]').click(); filterBy({ guide: 'Chaudière' })")
        equal(act("return [$('main .empty').textContent, chips()]"), ['Rien ne correspond à ce filtre.', ['Chaudière', 'En retard']])
        act("$('[data-key=filter-late]').click(); $('[data-key=filter-guide]').click(); filterBy({ room: 'Cabanon' })")
        equal(act("return names()"), ['Vidanger'])
        # In the journal and the agenda too, without what only makes sense for what is still to do.
        act("$('main .task .done').click(); press(\"C'est fait\"); $('[data-key=filter-room]').click(); press('Ratisser', 'main'); press(\"C'est fait\"); press(\"C'est fait\"); filterBy({ room: 'Cabanon', 'need-late': true }); tab('journal')")
        equal(act("return [names(), chips()]"), [['Vidanger'], ['Cabanon']])
        act("$('[data-key=filter]').click()")
        equal(act("return document.querySelector('dialog [type=checkbox]')"), None)
        act("press('Annuler'); $('[data-key=journal-agenda]').click()")
        equal(act("return [names(), document.querySelectorAll('.day.today .marks i').length]"), [['Vidanger'], 1])
        act("$('[data-key=filter-room]').click()")
        equal(act("return names().sort()"), ['Fuite', 'Ratisser', 'Tailler', 'Vidanger'])
        # All at once. What was chosen for what is to do had stayed.
        act("tab('items')")
        equal(act("return [$('main .empty').textContent, chips()]"), ['Aucun élément ne correspond à ce filtre.', ['En retard']])
        act("$('[data-key=filter]').click(); press('Tout effacer')")
        equal(act("return [$('dialog').open, chips(), names().length]"), [False, [], 5])
    finally:
        site.close()


def weather(browser):
    """The climate and the weather: off until the position is given, then followed by the guide, told above the tasks, and erased."""
    service, page = FakeWeather(), Page(browser)
    folder = Path(tempfile.mkdtemp(prefix='garden-home-e2e-weather-'))
    shutil.copytree(ROOT / 'app', folder / 'app')
    for name in ('index.html', 'js/openmeteo.js'):
        path = folder / 'app' / name
        path.write_text(re.sub(r'https://(archive-)?api\.open-meteo\.com', f'http://127.0.0.1:{service.port}', path.read_text()))
    site = static(folder / 'app')
    helpers = """
      const type = (text) => { const f = $('dialog [name=name]'); f.value = text; f.dispatchEvent(new Event('input', { bubbles: true })); };
      const data = () => JSON.parse(localStorage['garden-home']);
      const give = (answer) => { navigator.geolocation.getCurrentPosition = answer; };
      const months = () => data().tasks.map((x) => x.season.from);
    """
    act = lambda script: page.js(helpers + script)  # noqa: E731
    try:
        page.open(f'http://localhost:{site.port}/')
        act("tab('items'); $('#add').click(); type('Dahlia'); press('Enregistrer'); tab('settings'); press('Climat et météo', 'main')")
        equal([service.asked, act("return [months(), $('dialog').textContent.includes('10 km')]")], [[], [[5, 10], True]])
        # Cancelled while the device looks for the position: nothing is kept nor sent, and what is typed meanwhile stays.
        act("give((yes) => { window.found = () => yes({ coords: { latitude: 48.87654, longitude: 2.41234 } }); }); press('Utiliser ma position'); press('Annuler'); tab('items'); $('#add').click(); type('Brouette')")
        page.browser.js_async("window.found(); setTimeout(arguments[0], 300)")
        equal([service.asked, act("return [localStorage['garden-home-weather'] ?? null, $('dialog [name=name]')?.value]")], [[], [None, 'Brouette']])
        act("press('Annuler'); tab('settings'); press('Climat et météo', 'main')")
        # Refused: it is said, and nothing is sent.
        act("give((yes, no) => no({ code: 1 })); press('Utiliser ma position')")
        browser.wait("document.querySelector('#toast')", 'the reason')
        equal([service.asked, act("return [localStorage['garden-home-weather'] ?? null, $('#toast').textContent.includes('autorisée')]")], [[], [None, True]])
        act("give((yes) => yes({ coords: { latitude: 48.87654, longitude: 2.41234 } })); press('Utiliser ma position')")
        browser.wait("JSON.parse(localStorage['garden-home-weather'] ?? '{}').frosts", 'the weather to arrive')
        equal(sorted(service.asked), [('/v1/archive', '48.9', '2.4'), ('/v1/forecast', '48.9', '2.4')])
        # The position is not in the data. The dates are left out: a change made at 48.9 seconds would be taken for it.
        equal(act("tab('tasks'); return [$('.advice .name').textContent.includes('(-3'), $('.advice small').textContent.includes('Dahlia'), document.querySelectorAll('.advice').length, JSON.stringify(data()).replace(/\\d{4}-\\d\\d-\\d\\dT[\\d:.]+Z/g, '').includes('48.9')]"), [True, True, 1, False])
        # The new tasks follow the frosts. Those already there have not moved.
        act("tab('items'); $('#add').click(); type('Géranium')")
        equal(act("return $('dialog form').textContent.includes('14 avril')"), True)
        act("press('Enregistrer')")
        equal(act("return months()"), [5, 10, 5, 10])
        act("$('#add').click(); type('Bananier'); press('Enregistrer')")
        equal(act("return months().slice(4)"), [11, 5])
        # Told even without any task.
        page.js("const home = JSON.parse(localStorage['garden-home']); home.tasks = []; localStorage['garden-home'] = JSON.stringify(home); dispatchEvent(new StorageEvent('storage', { key: 'garden-home' })); tab('tasks')")
        equal(act("return document.querySelectorAll('.advice').length"), 1)
        # An entry that the person added is told too, once it is marked.
        act("tab('guide'); $('#add').click(); fill('name', 'Bougainvillier'); fill('task-0', 'Rempoter'); $('dialog [name=tender]').click(); press('Enregistrer')")
        equal(act("return [$('dialog').textContent.includes('Craint le gel'), $('dialog').textContent.includes('A soif')]"), [True, False])
        act("press('Modifier')")
        equal(act("return [$('dialog [name=tender]').checked, $('dialog [name=thirsty]').checked]"), [True, False])
        act("press('Annuler'); tab('items'); $('#add').click(); type('Bougainvillier'); press('Enregistrer'); tab('tasks')")
        equal(act("return $('.advice small').textContent.includes('Bougainvillier')"), True)
        # Opened again elsewhere, and without the permission: the place of the home stays, and the device is not asked where it is.
        page.open(f'http://localhost:{site.port}/')
        act("window.located = 0; give((yes, no) => { window.located += 1; no({ code: 1 }); }); navigator.permissions.query = async () => ({ state: 'denied' }); document.dispatchEvent(new Event('visibilitychange')); tab('settings'); press('Climat et météo', 'main')")
        equal(act("return [$('dialog').textContent.includes('48,9'), $('dialog').textContent.includes('Ce lieu est gardé'), window.located]"), [True, True, 0])
        # Another place, typed: what is wrong is told, and the first one stays until then.
        act("press('Changer de lieu'); press('Saisir le lieu'); fill('latitude', '95'); fill('longitude', '2'); press('Enregistrer')")
        equal(act("return [$('dialog form') !== null, $('#toast').textContent.includes('valide'), JSON.parse(localStorage['garden-home-weather']).latitude]"), [True, True, 48.9])
        act("const f = $('dialog [name=latitude]'); f.value = '45.9237, 6.8694'; f.dispatchEvent(new Event('input', { bubbles: true })); $('dialog [name=longitude]').value = ''; press('Enregistrer')")
        browser.wait("JSON.parse(localStorage['garden-home-weather']).latitude === 45.9 && JSON.parse(localStorage['garden-home-weather']).frosts", 'the weather of the other place')
        equal([service.asked[-2:], act("return $('dialog').open")], [[('/v1/forecast', '45.9', '6.9'), ('/v1/archive', '45.9', '6.9')], False])
        # Erased: nothing is left, and the usual dates come back.
        act("tab('settings'); press('Climat et météo', 'main')")
        equal(act("return $('dialog').textContent.includes('45,9')"), True)
        act("press('Effacer le lieu'); tab('tasks')")
        equal(act("return [localStorage['garden-home-weather'] ?? null, document.querySelectorAll('.advice').length]"), [None, 0])
    finally:
        site.close()
        service.stop()
        shutil.rmtree(folder)


def calendar(browser):
    site = static(ROOT / 'app')
    page, url = Page(browser), f'http://localhost:{site.port}/'
    try:
        page.open(url)
        page.js("tab('settings'); press(\"Mettre dans l'agenda\", 'main'); press('Exporter')")
        equal(page.js("return $('dialog #toast').textContent"), "Aucune tâche n'a de date.")
        page.js("press('Annuler'); tab('tasks'); $('#add').click(); fill('name', 'Tailler, éclaircir'); fill('due', '2099-03-04'); press('Enregistrer')")
        page.js("tab('settings'); press(\"Mettre dans l'agenda\", 'main'); press('Exporter')")
        lines = browser.downloaded('garden-home-*.ics').splitlines()
        equal([line for line in lines if line.startswith(('SUMMARY', 'DTSTART'))], ['DTSTART;VALUE=DATE:20990304', 'SUMMARY:Tailler\\, éclaircir (Jardin)'])
    finally:
        site.close()


def backup(browser):
    site = static(ROOT / 'app')
    page, url = Page(browser), f'http://localhost:{site.port}/'
    choose = "tab('settings'); const input = $('input[type=file]'), d = new DataTransfer(); d.items.add(new File([%s], 'x.json')); input.files = d.files; input.dispatchEvent(new Event('change'))"
    saved = "return localStorage.getItem('garden-home')"
    try:
        page.open(url)
        page.js("$('#add').click(); fill('name', 'Tondre 🌿'); press('Enregistrer'); tab('settings'); press('Exporter une sauvegarde', 'main')")
        text, before = browser.downloaded('garden-home-*.json'), page.js(saved)
        equal(json.loads(text), json.loads(before))
        page.js("tab('tasks'); $('#add').click(); fill('name', 'Autre'); press('Enregistrer')")
        changed = page.js(saved)

        # A wrong file changes nothing.
        for wrong, message in ((text[:-20], 'invalidData'), ('{"version": 99}', 'newerData')):
            page.js("$('#toast')?.remove();" + choose % json.dumps(wrong))
            browser.wait("document.querySelector('#toast')", f'the message {message}')
            equal([page.js(saved), page.js("return $('dialog').open")], [changed, False])

        # A right one asks first.
        page.js(choose % json.dumps(text))
        browser.wait("document.querySelector('dialog').open", 'the question')
        equal(page.js("const text = $('dialog .message').textContent; press('Annuler'); return text.includes('1 tâche(s) et 0 ligne(s)')"), True)
        equal(page.js(saved), changed)
        page.js(choose % json.dumps(text))
        browser.wait("document.querySelector('dialog').open", 'the question')
        page.js("press('Remplacer'); tab('tasks')")
        equal([page.js('return names()'), json.loads(page.js(saved))], [['Tondre 🌿'], json.loads(before)])
    finally:
        site.close()


# Fingers on the plan, in pixels from its top left corner. A script cannot capture a real pointer.
FINGERS = """
  Element.prototype.setPointerCapture = () => {};
  const canvas = () => $('.canvas');
  const finger = (type, [x, y], pointerId = 1) => { const { left, top } = canvas().getBoundingClientRect(); ((type === 'pointerdown' && document.elementFromPoint(left + x, top + y)) || canvas()).dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId, clientX: left + x, clientY: top + y })); };
  const drag = (from, to) => { finger('pointerdown', from); const on = canvas(); finger('pointermove', [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2]); finger('pointermove', to); finger('pointerup', to); return on; };
  const tap = (at) => { finger('pointerdown', at); finger('pointerup', at); };
  const middle = (selector) => { const { left, top, width, height } = $(selector).getBoundingClientRect(); const box = canvas().getBoundingClientRect(); return [left + width / 2 - box.left, top + height / 2 - box.top]; };
  const plan = () => JSON.parse(localStorage['garden-home']).plan;
  const shapes = () => plan().shapes.filter((s) => !s.deletedAt);
  const wide = (points) => Math.round((Math.max(...points.map((p) => p[0])) - Math.min(...points.map((p) => p[0]))) * 10) / 10;
  const tool = (name) => $(`[data-key=tool-${name}]`);
"""


def drawing(browser):
    site = static(ROOT / 'app')
    page, url = Page(browser), f'http://localhost:{site.port}/'
    act = lambda script: page.js(FINGERS + script)  # noqa: E731
    ready = lambda: browser.wait("document.querySelector('.canvas')?.childNodes.length", 'the plan to be drawn')  # noqa: E731
    try:
        page.open(url)
        page.js("tab('items'); $('#add').click(); fill('name', 'Chaudière'); press('Enregistrer'); press('Chaudière', 'main')")
        equal(page.js("return $('dialog').textContent.includes('plan')"), False)  # no plan yet
        page.js("press('Ajouter une tâche'); fill('name', 'Entretenir'); press('Enregistrer'); tab('plan'); press('Commencer le plan', 'main')")
        ready()
        equal(act("return [$('#title').textContent, $('#back').hidden, $('main .bar .chip[aria-pressed=true]').textContent]"), ['Modifier le plan', False, 'Rez-de-chaussée'])

        # A room is drawn, then named and measured. Undone and done again.
        act("add('room'); drag([200, 50], [320, 130])")
        equal(act("return [$('dialog h2').textContent, shapes().length, Boolean($('.sketch'))]"), ['Pièce ou zone', 0, True])
        act("press('Annuler')")
        browser.wait("!document.querySelector('.sketch')", 'the drawing to be dropped')
        equal(act("return [shapes().length, document.querySelectorAll('[data-hit=shape]').length]"), [0, 0])
        act("drag([200, 50], [320, 130])")
        act("fill('name', 'Salon <b>'); fill('width', 'x'); press('Enregistrer')")
        equal(act("return [$('dialog').open, $('#toast').textContent]"), [True, "Cette dimension n'est pas valide."])
        equal(act("return $('#toast').getBoundingClientRect().bottom <= $('dialog .primary').getBoundingClientRect().top"), True)  # the button can be used again
        act("fill('width', '5,0'); fill('height', '4.0'); press('Enregistrer')")
        equal(act("return [shapes().map((s) => [s.name, s.kind, wide(s.points)]), $('.status').textContent.startsWith('Salon <b> 20\u00a0m²'), $('main b')]"), [[['Salon <b>', 'room', 5]], True, None])
        act("tool('undo').click()")
        equal(act("return [shapes(), tool('undo').disabled]"), [[], True])
        act("tool('redo').click()")
        equal(act("return [shapes().length, tool('redo').disabled]"), [1, True])

        # A corner and a door: the door follows its wall.
        act("$('[data-key=canvas]').focus(); press('Rez-de-chaussée', 'main')")
        act("const at = middle('[data-hit=shape]'); tap(at)")
        act("add('door'); const { left, top, width } = $('[data-hit=shape]').getBoundingClientRect(); const box = canvas().getBoundingClientRect(); tap([left + width / 2 - box.left, top + 2 - box.top])")
        equal(act("return plan().openings.map((o) => [o.kind, o.width, o.angle])"), [['door', 0.9, 0]])
        act("tool('select').click(); tap(middle('[data-hit=shape]'))")
        act("window.before = plan().openings[0]; const from = middle('[data-key=corner-1]'); drag(from, [from[0] + 60, from[1]])")
        equal(act("return [wide(shapes()[0].points) > 5, plan().openings[0].x > window.before.x, document.querySelectorAll('[data-hit=corner]').length]"), [True, True, 4])
        # A whole wall is pushed: its length does not change, and the sides beside it are measured above the finger meanwhile.
        act("window.before = JSON.stringify(shapes()[0].points); window.at = middle('[data-key=middle-0]'); const [x, y] = window.at; finger('pointerdown', [x, y], 1); finger('pointermove', [x + 4, y - 20], 1); finger('pointermove', [x + 4, y - 30], 1)")
        equal(act("return / m/.test($('.measure').textContent.replaceAll('\\u00a0', ' '))"), True)
        act("const [x, y] = window.at; finger('pointerup', [x + 4, y - 30], 1)")
        equal(act("const was = JSON.parse(window.before), { points } = shapes()[0]; return [points.length, points[0][1] < was[0][1], points[0][1] === points[1][1], points[0][0] - was[0][0], $('.measure')]"), [4, True, True, 0, None])
        act("tool('undo').click()")
        equal(act("return JSON.stringify(shapes()[0].points) === window.before"), True)
        act("const [x, y] = middle('[data-key=middle-0]'); tap([x + 6, y + 10])")
        equal(act("return [shapes()[0].points.length, $('.status strong').textContent]"), [4, 'Côté 1'])
        act("press('Ajouter un coin', 'main')")  # in the middle: the wall stays straight
        equal(act("return [shapes()[0].points.length, shapes()[0].points[1][1] - shapes()[0].points[0][1], $('.status').textContent]"), [5, 0, 'Coin 2Retirer ce coin'])
        act("press('Retirer ce coin', 'main')")
        equal(act("return shapes()[0].points.length"), 4)
        # A corner dragged onto the next one is no longer there.
        act("drag(middle('[data-key=corner-0]'), middle('[data-key=corner-1]'))")
        equal(act("return shapes()[0].points.length"), 3)
        act("tool('undo').click()")
        equal(act("return shapes()[0].points.length"), 4)
        # With the keyboard: 10 cm to the right.
        act("window.before = shapes()[0].points[0][0]; $('[data-hit=shape]').focus(); document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))")
        equal(act("return [Math.round((shapes()[0].points[0][0] - window.before) * 10), document.activeElement.dataset.hit]"), [1, 'shape'])

        # The browser is told not to click by itself where a finger was: it could be on a dialog that has just opened.
        equal(act("const e = new Event('touchstart', { bubbles: true, cancelable: true }); $('.canvas').lastChild.dispatchEvent(e); return e.defaultPrevented"), True)

        # Two fingers zoom, and draw nothing.
        act("window.before = $('.scale i').style.width + $('.scale').textContent; finger('pointerdown', [150, 100], 1); finger('pointerdown', [250, 100], 2); finger('pointermove', [310, 100], 2); finger('pointerup', [310, 100], 2); finger('pointerup', [150, 100], 1)")
        equal(act("return [$('.scale i').style.width + $('.scale').textContent !== window.before, shapes().length]"), [True, 1])
        act("press('Rez-de-chaussée', 'main'); $('.stage .group:not(.steps)').lastChild.click()")

        # Adding an item keeps what can be undone.
        act("add('item'); press('Ajouter un élément'); fill('name', 'Lampe'); press('Enregistrer')")
        equal(act("return tool('undo').disabled"), False)
        # With the keyboard, Delete removes what has the focus, not what is selected.
        act("tool('select').click(); tap(middle('[data-hit=shape]')); $('[data-hit=opening]').focus(); document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete', bubbles: true }))")
        equal(act("return [shapes().length, plan().openings.filter((o) => !o.deletedAt).length]"), [1, 0])
        act("tool('undo').click()")
        equal(act("return [shapes().length, plan().openings.filter((o) => !o.deletedAt).length]"), [1, 1])

        # An item is put on the plan, where its state is seen. Its task is done from there.
        act("add('item'); press('Chaudière')")
        equal(act("return $('.status').textContent"), ' Touchez l\'endroit où se trouve «\u00a0Chaudière\u00a0».')
        act("tap([middle('[data-hit=shape]')[0], middle('[data-hit=shape]')[1] + 12])")
        page.js('history.back()')
        browser.wait("document.querySelector('#title').textContent === 'Plan'", 'the plan to look at')
        ready()
        equal(act("return [$('.pin').getAttribute('class'), $('.pin').getAttribute('aria-label'), $('main .chip .count').textContent]"), ['pin now selected', 'Chaudière, À faire maintenant', '1'])
        act("tap(middle('.pin .disc')); $('dialog .done').click(); press(\"C'est fait\")")
        equal(act("return [$('dialog h2').textContent, $('dialog .done'), $('.pin').getAttribute('aria-label')]"), ['Chaudière', None, 'Chaudière'])
        act("press('Annuler', '#toast')")
        equal(act("return [Boolean($('dialog .done')), $('.pin').getAttribute('aria-label')]"), [True, 'Chaudière, À faire maintenant'])

        # From outside, the house is seen. The plan is still there the next time.
        page.open(url)
        page.js("tab('plan')")
        ready()
        equal(act("return [$('main .bar [aria-pressed=true]').textContent, $('[data-hit=house]').textContent]"), ['Extérieur', 'Maison'])
        act("tap(middle('.house .floor'))")
        equal(act("return [$('main .bar .chip[aria-pressed=true]').textContent, document.querySelectorAll('.pin').length]"), ['Rez-de-chaussée1', 1])

        # From the page of an item, to its place on the plan. Then a level is added and deleted.
        page.js("tab('items'); press('Chaudière', 'main'); press('Voir sur le plan')")
        ready()
        equal(act("return [$('#title').textContent, $('.pin.selected .name').textContent]"), ['Plan', 'Chaudière'])
        act("$('.edit').click(); press('Niveaux', 'main'); press('Ajouter un niveau'); fill('name', 'Étage'); press('Enregistrer')")
        equal(act("return [...document.querySelectorAll('main .bar .chip')].map((c) => c.textContent)"), ['Extérieur', 'Rez-de-chaussée', 'Étage', 'Niveaux'])
        act("press('Niveaux', 'main'); press('Rez-de-chaussée'); press('Supprimer le niveau'); press('Supprimer')")
        equal(act("return [shapes().length, JSON.parse(localStorage['garden-home']).items[0].spot ?? null]"), [0, None])
        act("tool('undo').click()")
        equal(act("return [shapes().length, Boolean(JSON.parse(localStorage['garden-home']).items[0].spot)]"), [1, True])

        # What was changed elsewhere, such as by a backup, cannot be undone or redone, even after an edit that changes nothing.
        equal(act("return tool('redo').disabled"), False)
        act("const home = JSON.parse(localStorage['garden-home']); home.plan.shapes.find((s) => !s.deletedAt).name = 'Importé'; localStorage['garden-home'] = JSON.stringify(home); dispatchEvent(new StorageEvent('storage', { key: 'garden-home' }))")
        equal(act("return [tool('undo').disabled, tool('redo').disabled]"), [True, True])
        act("press('Rez-de-chaussée', 'main'); $('[data-hit=shape]').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); press('Modifier', 'main'); press('Enregistrer')")
        equal(act("return [tool('undo').disabled, tool('redo').disabled, shapes().map((s) => s.name)]"), [True, True, ['Importé']])
    finally:
        site.close()


def doors(browser):
    """A door or a window that is touched is always selected, so that it can be deleted."""
    site = static(ROOT / 'app')
    page, url = Page(browser), f'http://localhost:{site.port}/'
    act = lambda script: page.js(FINGERS + script)  # noqa: E731
    room = "$('[data-hit=shape]').getBoundingClientRect()"
    on = "const { left, top, width, height } = " + room + "; const box = canvas().getBoundingClientRect(); const above = [left + width / 2 - box.left, top + 2 - box.top], beside = [left + 2 - box.left, top + height / 2 - box.top]; "
    state = "return [$('.status strong')?.textContent, $('dialog').open, plan().openings.filter((o) => !o.deletedAt).length]"
    try:
        page.open(url)
        page.js("tab('plan'); press('Commencer le plan', 'main')")
        browser.wait("document.querySelector('.canvas')?.childNodes.length", 'the plan to be drawn')
        act("add('room'); tap(middle('[data-key=canvas]')); press('Enregistrer'); $('.stage [aria-label^=Tout]').click()")
        # Every tool is visible at once. What is added is selected, and nothing more is added by the next touch.
        equal(act("const bar = $('.toolbar'); return [[...bar.querySelectorAll('button')].map((b) => b.textContent), bar.scrollWidth <= bar.clientWidth]"), [['Choisir', 'Ajouter', 'Importer'], True])
        act("add('door')")
        equal(act("return [tool('add').getAttribute('aria-pressed'), tool('select').getAttribute('aria-pressed'), $('.status').textContent]"), ['true', 'false', 'Porte Touchez un mur pour y placer une porte.'])
        act("tool('select').click()")
        # With the tool that adds them: a second one is not put over the first.
        for kind, where, name, count in (('door', 'above', 'Porte', 1), ('window', 'beside', 'Fenêtre', 2)):
            act(f"add('{kind}'); {on} tap({where}); add('{kind}'); tap({where})")
            equal(act(state), [name, False, count])
            equal(act("return tool('select').getAttribute('aria-pressed')"), 'true')
        # When their room is selected: neither the handle of the wall nor its length is over them.
        for where, name, count in (('above', 'Porte', 1), ('beside', 'Fenêtre', 0)):
            act("tap(middle('[data-hit=shape]'))")
            equal(act("return [$('.status strong').textContent, document.querySelectorAll('[data-hit=middle]').length]"), ['Pièce', 4])
            act(f"{on} tap({where})")
            equal(act(state)[:2], [name, False])
            act("press('Supprimer', 'main')")
            equal(act(state)[2], count)
    finally:
        site.close()


def gates(browser):
    """The precise kinds of doors and windows, and the gates: on the side of a zone, or anywhere else."""
    site = static(ROOT / 'app')
    page, url = Page(browser), f'http://localhost:{site.port}/'
    act = lambda script: page.js(FINGERS + "const open = () => plan().openings.filter((o) => !o.deletedAt).map((o) => [o.kind, o.style ?? null, o.width]); const chips = () => [...document.querySelectorAll('.status .chip, .choices.bar .chip')].filter((c) => c.dataset.key?.startsWith('style-')).map((c) => c.textContent); " + script)  # noqa: E731
    try:
        page.open(url)
        page.js("tab('items'); $('#add').click(); fill('name', 'Banc'); press('Enregistrer')")
        page.js("""const home = JSON.parse(localStorage['garden-home']); const updatedAt = '2026-12-01T10:00:00.000Z';
          const box = (id, levelId, kind, x, y, w, h) => ({ id, name: '', levelId, kind, points: [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], updatedAt });
          home.plan = { levels: [['outside', null], ['ground', 0]].map(([id, floor]) => ({ id, name: '', floor, updatedAt })), shapes: [box('l1', 'outside', 'lawn', 0, 0, 12, 10), box('s1', 'ground', 'room', 2, 2, 6, 5)],
            openings: [{ id: 'w1', levelId: 'ground', kind: 'window', x: 5, y: 2, angle: 0, width: 1.4, updatedAt }] };
          localStorage['garden-home'] = JSON.stringify(home); dispatchEvent(new StorageEvent('storage', { key: 'garden-home' })); tab('plan'); document.querySelector('[data-key=level-ground]').click(); document.querySelector('.edit').click()""")
        browser.wait("document.querySelector('[data-hit=opening]')", 'the plan to be drawn')
        # One that was drawn before can become a patio door.
        act("tap(middle('[data-key=opening-w1] .touch')); press('Modifier', 'main')")
        equal(act("return [$('dialog h2').textContent, [...$('dialog form').elements.style.options].map((o) => o.textContent)]"), ['Fenêtre', ['Porte', "Porte d'entrée", 'Porte intérieure', 'Porte-fenêtre', 'Porte coulissante', 'Baie vitrée', 'Porte de garage basculante', 'Porte de garage avec portillon à gauche', 'Porte de garage avec portillon à droite', 'Passage sans porte', 'Fenêtre', 'Fenêtre coulissante']])
        act("fill('style', 'patioDoor'); fill('width', '2,4'); press('Enregistrer')")
        equal(act("return [open(), $('.status strong').textContent]"), [[['door', 'patioDoor', 2.4]], 'Baie vitrée'])
        # The kind is chosen before the wall is touched.
        act("add('door')")
        equal(act("return chips()"), ['Porte', "Porte d'entrée", 'Porte intérieure', 'Porte-fenêtre', 'Porte coulissante', 'Baie vitrée', 'Porte de garage basculante', 'Porte de garage avec portillon à gauche', 'Porte de garage avec portillon à droite', 'Passage sans porte'])
        act("$('[data-key=style-frontDoor]').click(); const { left, top, height } = $('[data-hit=shape]').getBoundingClientRect(); const at = canvas().getBoundingClientRect(); tap([left + 2 - at.left, top + height / 2 - at.top])")
        equal(act("return open()[1]"), ['door', 'frontDoor', 0.9])
        # A garage door: the place of its panel once lifted, and the door that is in it.
        drawn = "return [...document.querySelectorAll('.opening.selected path')].map((p) => [p.classList.contains('lifted'), p.getAttribute('d').includes('A')])"
        equal(act(drawn), [[False, True]])
        for style, name, paths in (('garageDoor', 'Porte de garage basculante', [[True, False], [False, False]]), ('rightWicketGarageDoor', 'Porte de garage avec portillon à droite', [[True, False], [False, True]])):
            act(f"press('Modifier', 'main'); fill('style', '{style}'); fill('width', '2,4'); press('Enregistrer')")
            equal(act("return [open()[1], $('.status strong').textContent]"), [['door', style, 2.4], name])
            equal(act(drawn), paths)
        # A gate, on the side of the lawn, then moved away from it.
        act("$('[data-key=level-outside]').click()")
        browser.wait("document.querySelector('[data-key=shape-l1]')", 'the garden to be drawn')
        act("add('gate'); $('[data-key=style-electricGate]').click(); const { left, top, width } = $('[data-key=shape-l1]').getBoundingClientRect(); const at = canvas().getBoundingClientRect(); tap([left + width / 2 - at.left, top + 2 - at.top])")
        equal(act("const { kind, style, y, angle, width } = plan().openings[2]; return [kind, style, y, angle, width, $('.status strong').textContent]"), ['gate', 'electricGate', 0, 0, 3.5, 'Portail électrique'])
        act("const from = middle('.opening.selected .touch'); drag(from, [from[0], from[1] + 60])")
        equal(act("return plan().openings[2].y > 0.5"), True)
        act("press('Modifier', 'main'); fill('angle', '90'); press('Enregistrer')")
        equal(act("return [plan().openings[2].angle, plan().openings[2].style]"), [90, 'electricGate'])
        # Outside the drawing, touching it opens its page.
        act("history.back()")
        browser.wait("!document.querySelector('[data-key=tool-add]')", 'the drawing to be left')
        act("$('.opening[aria-label=\"Portail électrique\"]').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))")
        equal(act("return $('dialog h2').textContent"), 'Portail électrique')
        act("press('Suivre son entretien')")
        equal(act("return [$('dialog [name=name]').value, $('dialog [name=guide]').value, $('dialog [name=areaId]').selectedOptions[0].textContent, document.querySelectorAll('dialog [name^=care-]').length]"), ['Portail électrique', 'electricGate', 'Jardin', 5])
        act("press('Enregistrer')")
        equal(act("const { items, tasks, plan: { openings } } = JSON.parse(localStorage['garden-home']); return [items[1].name, items[1].part.id === openings[2].id, tasks.length]"), ['Portail électrique', True, 5])
        act("$('.opening[aria-label=\"Portail électrique\"]').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))")
        equal(act("return [...document.querySelectorAll('dialog .name')].some((n) => n.textContent === 'Suivre son entretien')"), False)
        act("press('Fermer'); turn()")
        browser.wait("document.querySelector('.model .gate')", 'the model to be drawn')
        # The garage door and the one in it.
        act("$('[data-key=level-ground]').click()")
        equal(act("return document.querySelectorAll('.model g > .leaf + .leaf').length > 0"), True)
        act("turn()")
        browser.wait("$('.opening[aria-label^=\\'Porte de garage\\']')".replace('$(', 'document.querySelector('), 'the plan to be back')
        act("$('.opening[aria-label^=\\'Porte de garage\\']').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); press('Suivre son entretien')")
        equal(act("return [$('dialog [name=guide]').value, document.querySelectorAll('dialog [name^=care-]').length]"), ['garageDoor', 3])
    finally:
        site.close()


def fences(browser):
    """What encloses a garden or a terrace: on the side of a zone, drawn with the finger, made shorter, with a gate. And a covered terrace, with an opening and no door."""
    site = static(ROOT / 'app')
    page, url = Page(browser), f'http://localhost:{site.port}/'
    act = lambda script: page.js(FINGERS + "const open = () => plan().openings.filter((o) => !o.deletedAt).map((o) => [o.kind, o.style ?? null, o.x, o.y, Math.abs(o.angle) % 180, o.width]); const spot = (x, y) => { const box = $('[data-key=shape-z1]').getBoundingClientRect(); const at = canvas().getBoundingClientRect(); return [box.left - at.left + (x / 6) * box.width, box.top - at.top + (y / 4) * box.height]; }; " + script)  # noqa: E731
    try:
        page.open(url)
        page.js("tab('items'); $('#add').click(); fill('name', 'Banc'); press('Enregistrer')")
        page.js("""const home = JSON.parse(localStorage['garden-home']); const updatedAt = '2026-12-01T10:00:00.000Z';
          const box = (id, levelId, kind, x, y, w, h) => ({ id, name: '', levelId, kind, points: [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], updatedAt });
          home.plan = { levels: [['outside', null], ['ground', 0]].map(([id, floor]) => ({ id, name: '', floor, updatedAt })), shapes: [box('l1', 'outside', 'lawn', 0, 0, 12, 10), box('z1', 'outside', 'terrace', 2, 2, 6, 4), box('s1', 'ground', 'room', 2, -3, 6, 4)], openings: [] };
          localStorage['garden-home'] = JSON.stringify(home); dispatchEvent(new StorageEvent('storage', { key: 'garden-home' })); tab('plan'); document.querySelector('[data-key=level-outside]').click(); document.querySelector('.edit').click()""")
        browser.wait("document.querySelector('[data-key=shape-z1]')", 'the plan to be drawn')
        # The browser tells the new size of the canvas a little after it changed, such as in Safari: until then, the plan can be larger than it.
        whole = lambda: browser.wait("(document.querySelector('[aria-label=\"Tout voir\"]').click(), document.querySelector('[data-key=shape-l1]').getBoundingClientRect().bottom < document.querySelector('.canvas').getBoundingClientRect().bottom)", 'the whole plan to be in view')  # noqa: E731
        # Touching the side of the terrace: the low wall goes all along it.
        act("add('fence')")
        equal(act("return [...document.querySelectorAll('[data-key^=style-]')].map((c) => c.textContent)"), ['Clôture', 'Muret', 'Mur de jardin', 'Garde-corps', 'Haie'])
        act("$('[data-key=style-lowWall]').click(); tap(spot(3, 4.05))")
        equal(act("return [open(), $('.status strong').textContent]"), [[['fence', 'lowWall', 5, 6, 0, 6]], 'Muret'])
        act("for (let i = 0; i < 2; i++) $('[aria-label=\"Agrandir\"]').click()")  # the ends are not put in line with what is less than 9 pixels away
        # Its end is dragged, which leaves a way through. A tap on it changes nothing.
        act("tap(middle('[data-key=end-0] .touch'))")
        act("const from = middle('[data-key=end-0] .touch'); drag(from, spot(3, 4))")
        equal(act("const [[, , x, y, , width]] = open(); return [x, y, width, $('.status strong').textContent]"), [3.5, 6, 3, 'Muret'])
        # Its exact length: the end at the corner of the terrace stays there.
        act("press('Modifier', 'main'); fill('width', '4'); press('Enregistrer')")
        equal(act("const [[, , x, , , width]] = open(); return [x, width]"), [4, 4])
        # A hedge has the usual thickness, and another one can be typed. A fence is thin.
        act("press('Modifier', 'main')")
        equal(act("const f = $('dialog form').elements; const now = () => [f.height.value, f.depth.value, f.depth.closest('.field').checkVisibility()]; const before = now(); fill('style', 'fence'); const thin = now(); fill('style', 'hedge'); return [before, thin, now()]"), [['0,8', '0,2', True], ['1,6', '0,2', False], ['1,6', '0,6', True]])
        act("fill('depth', '0,8'); press('Enregistrer')")
        equal(act("const [{ style, height, depth }] = plan().openings; return [style, height ?? null, depth]"), ['hedge', None, 0.8])
        act("press('Modifier', 'main'); fill('style', 'lowWall'); fill('depth', '0,2'); press('Enregistrer')")
        equal(act("const [{ style, height, depth }] = plan().openings; return [style, height ?? null, depth ?? null]"), ['lowWall', None, None])
        # A fence is drawn from an end to the other, and a gate goes in it. The canvas is smaller once a tool is chosen: the whole plan is then shown again. From a corner of the lawn to the next one, whatever the size of the screen.
        act("add('fence'); $('[data-key=style-fence]').click();")
        whole()
        act("drag(spot(-1.9, 7.9), spot(9.9, 7.9))")
        equal(act("return open()[1]"), ['fence', None, 6, 10, 0, 12])
        act("add('gate'); $('[data-key=style-wicketGate]').click();")
        whole()
        act("tap(spot(2, 8))")
        equal(act("return open()[2]"), ['gate', 'wicketGate', 4, 10, 0, 1])
        # The terrace is raised, and a pool is dug in it. A room has no such height.
        act("$('[data-key=shape-z1]').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); press('Modifier', 'main')")
        equal(act("const { rise, kind } = $('dialog form').elements; const before = rise.value; fill('kind', 'room'); const room = rise.checkVisibility(); fill('kind', 'terrace'); return [before, room, rise.checkVisibility()]"), ['0', False, True])
        act("fill('rise', '0,4'); press('Enregistrer')")
        act("press('Copier', 'main'); press('Modifier', 'main'); fill('kind', 'pool'); fill('width', '3'); fill('height', '2'); fill('rise', '-1,5'); press('Enregistrer')")
        equal(act("return shapes().map(({ kind, height }) => [kind, height ?? null])"), [['lawn', None], ['terrace', 0.4], ['room', None], ['pool', -1.5]])
        # An opening without a door, in the wall of a room.
        act("$('[data-key=level-ground]').click()")
        browser.wait("document.querySelector('[data-key=shape-s1]')", 'the room to be drawn')
        act("add('door'); $('[data-key=style-passage]').click(); const { left, top, width } = $('[data-key=shape-s1]').getBoundingClientRect(); const at = canvas().getBoundingClientRect(); tap([left + width / 2 - at.left, top + 2 - at.top])")
        equal(act("return [open()[3].filter((_, i) => i !== 2), $('.status strong').textContent]"), [['door', 'passage', -3, 0, 1.2], 'Passage sans porte'])
        # Outside the drawing, a fence opens its page.
        act("$('[data-key=level-outside]').click(); history.back()")
        browser.wait("!document.querySelector('[data-key=tool-add]')", 'the drawing to be left')
        act("$('.opening[aria-label=\"Muret\"]').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))")
        equal(act("return $('dialog h2').textContent"), 'Muret')
        act("press('Suivre son entretien')")
        equal(act("return [$('dialog [name=name]').value, $('dialog [name=guide]').value, $('dialog [name=areaId]').selectedOptions[0].textContent]"), ['Muret', 'gardenWall', 'Jardin'])
        act("press('Annuler'); if ($('dialog').open) press('Fermer'); $('.opening[aria-label=\"Muret\"]').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))")
        act("press('Ajouter une tâche'); fill('name', 'Nettoyer le muret'); press('Enregistrer')")
        equal(act("const { tasks: [{ part }], plan: { openings: [{ id }] } } = JSON.parse(localStorage['garden-home']); return part.id === id"), True)
        act("if ($('dialog').open) press('Fermer'); turn()")
        browser.wait("document.querySelector('.model .fence')", 'the model to be drawn')
        equal(act("return [document.querySelectorAll('.model .fence').length, document.querySelectorAll('.model .gate').length]"), [3, 1])
        equal(act("return [[...document.querySelectorAll('.model .relief')].map((n) => n.getAttribute('class')), document.querySelectorAll('.model .relief .water').length]"), [['relief kind-terrace', 'relief kind-pool'], 1])
        act("$('.relief.kind-pool').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))")
        equal(act("return $('dialog h2').textContent"), 'Piscine')
    finally:
        site.close()


def bends(browser):
    """A fence that turns, changed like the walls of a room: sides pushed, corners added, moved and removed, a side with an exact length, and several fences that become one."""
    site = static(ROOT / 'app')
    page, url = Page(browser), f'http://localhost:{site.port}/'
    act = lambda script: page.js(FINGERS + "const all = () => plan().openings.filter((o) => !o.deletedAt); const spot = (x, y) => { const box = $('[data-key=shape-l1]').getBoundingClientRect(); const at = canvas().getBoundingClientRect(); return [box.left - at.left + (x / 12) * box.width, box.top - at.top + (y / 10) * box.height]; }; const bar = () => $('.status p').textContent.replaceAll('\u00a0', ' '); " + script)  # noqa: E731
    try:
        page.open(url)
        page.js("tab('items'); $('#add').click(); fill('name', 'Banc'); press('Enregistrer')")
        page.js("""const home = JSON.parse(localStorage['garden-home']); const updatedAt = '2026-12-01T10:00:00.000Z';
          home.plan = { levels: [['outside', null], ['ground', 0]].map(([id, floor]) => ({ id, name: '', floor, updatedAt })), shapes: [{ id: 'l1', name: '', levelId: 'outside', kind: 'lawn', points: [[0, 0], [12, 0], [12, 10], [0, 10]], updatedAt }],
            openings: [{ id: 'f1', levelId: 'outside', kind: 'fence', x: 5, y: 3, angle: 0, width: 8, updatedAt }] };
          localStorage['garden-home'] = JSON.stringify(home); dispatchEvent(new StorageEvent('storage', { key: 'garden-home' })); tab('plan'); document.querySelector('[data-key=level-outside]').click(); document.querySelector('.edit').click()""")
        browser.wait("document.querySelector('[data-key=shape-l1]')", 'the plan to be drawn')
        browser.wait("(document.querySelector('[aria-label=\"Tout voir\"]').click(), document.querySelector('[data-key=shape-l1]').getBoundingClientRect().bottom < document.querySelector('.canvas').getBoundingClientRect().bottom)", 'the whole plan to be in view')
        # The middle of the side pushes it, like a wall. A corner is added with the button, then dragged: it is still a single fence.
        ready = lambda selector: browser.wait(f"document.querySelector('{selector}')", f'{selector} to be drawn')  # noqa: E731
        act("tap(spot(3, 3)); for (let i = 0; i < 2; i++) $('[aria-label=\"Agrandir\"]').click()")  # the middle of a side is only there when there is room to touch it
        ready('[data-key=span-0]')
        act("drag(middle('[data-key=span-0] .touch'), spot(5, 4))")
        equal(act("const [{ x, y, width, bends }] = all(); return [x, y, width, bends ?? null]"), [5, 4, 8, None])
        act("$('[data-key=tool-undo]').click(); tap(middle('[data-key=span-0] .touch'))")
        act("press('Ajouter un coin', 'main')")
        ready('[data-key=end-2]')
        equal(act("return bar()"), 'Coin 1')
        act("drag(middle('[data-key=end-1] .touch'), spot(5, 7))")
        equal(act("return [all().length, all()[0].bends.length, document.querySelectorAll('[data-key^=end-]').length, $('[data-key=end-1]').getAttribute('aria-label'), bar()]"), [1, 1, 3, 'Coin 1', 'Clôture 11,31 m'])
        # An end is put in line with the corner. The corner is touched, then removed.
        act("drag(middle('[data-key=end-2] .touch'), spot(11, 7.1))")
        equal(act("return bar()"), 'Clôture 11,66 m')
        # A side has an exact length, and what comes after it follows.
        act("tap(middle('[data-key=span-1] .touch'))")
        equal(act("return bar()"), 'Côté 2 6 m')
        act("press('Modifier', 'main'); $('dialog [name=length]').value = '4'; press('Enregistrer')")
        equal(act("return bar()"), 'Côté 2 4 m')
        # Its length is touched too, as on a room. Only a side that has one before it has an angle.
        act("$('[data-key=end-1]').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); tap(middle('[data-key=side-0] .touch'))")
        equal(act("const f = $('dialog form').elements; const found = [$('dialog h2').textContent, f.corner ?? null]; press('Annuler'); tap(middle('[data-key=side-1] .touch')); return [...found, $('dialog h2').textContent, Number($('dialog [name=corner]').value.replace(',', '.')) > 90]"), ['Côté 1', None, 'Côté 2', True])
        act("press('Annuler')")
        # A gate goes in this side, and cuts the fence there.
        act("add('gate'); $('[data-key=style-wicketGate]').click()")
        ready('[data-key=shape-l1]')
        act("tap(spot(7, 7))")
        ready('.opening.fence')
        equal(act("return [all()[1].kind, document.querySelectorAll('.opening.fence .gap').length]"), ['gate', 2])
        act("$('.opening.fence').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))")
        ready('[data-key=end-1]')
        act("tap(middle('[data-key=end-1] .touch'))")
        equal(act("return bar()"), 'Coin 1')
        act("press('Retirer ce coin', 'main')")
        equal(act("return ['bends' in all()[0], document.querySelectorAll('[data-key^=end-]').length]"), [False, 2])
        act("$('[data-key=tool-undo]').click()")
        equal(act("return all()[0].bends.length"), 1)
        # Another fence starts at its end: they become one, and undoing gives both back.
        act("add('fence'); $('[data-key=style-fence]').click()")
        ready('[data-key=shape-l1]')
        act("drag(spot(9, 7), spot(9, 1))")
        equal(act("return [all().length, [...document.querySelectorAll('.status button')].map((b) => b.textContent)]"), [3, ['Réunir', 'Modifier', 'Supprimer']])
        act("press('Réunir', 'main')")
        equal(act("return [all().map((o) => [o.kind, o.bends?.length ?? 0]).sort(), bar().startsWith('Clôture 15,')]"), [[['fence', 2], ['gate', 0]], True])
        act("$('[data-key=tool-undo]').click()")
        equal(act("return all().length"), 3)
        act("$('[data-key=tool-redo]').click(); history.back()")
        browser.wait("!document.querySelector('[data-key=tool-add]')", 'the drawing to be left')
        # In the model, each of its sides is there, but it is reached once with the keyboard.
        act("turn()")
        browser.wait("document.querySelector('.model .fence')", 'the model to be drawn')
        equal(act("return [document.querySelectorAll('.model .fence').length, document.querySelectorAll('.model .fence[tabindex]').length]"), [4, 1])
    finally:
        site.close()


def gutters(browser):
    """A gutter along the walls that turns with the house, and its downpipe, put where the person wants, with a task about it."""
    site = static(ROOT / 'app')
    page, url = Page(browser), f'http://localhost:{site.port}/'
    act = lambda script: page.js(FINGERS + "const all = () => plan().openings.filter((o) => !o.deletedAt); const spot = (x, y) => { const box = $('[data-key=shape-s1]').getBoundingClientRect(); const at = canvas().getBoundingClientRect(); return [box.left - at.left + (x / 8) * box.width, box.top - at.top + (y / 6) * box.height]; }; const styles = () => all().map((o) => [o.kind, o.style]); " + script)  # noqa: E731
    ready = lambda selector: browser.wait(f"document.querySelector('{selector}')", f'{selector} to be drawn')  # noqa: E731
    try:
        page.open(url)
        page.js("tab('items'); $('#add').click(); fill('name', 'Banc'); press('Enregistrer')")
        page.js("""const home = JSON.parse(localStorage['garden-home']); const updatedAt = '2026-12-01T10:00:00.000Z';
          home.areas.push({ id: 'h', name: 'Maison', icon: 'house', updatedAt });
          home.plan = { levels: [['outside', null], ['ground', 0]].map(([id, floor]) => ({ id, name: '', floor, updatedAt })), shapes: [{ id: 's1', name: 'Salon', levelId: 'ground', kind: 'room', points: [[0, 0], [8, 0], [8, 6], [0, 6]], updatedAt }], openings: [] };
          localStorage['garden-home'] = JSON.stringify(home); dispatchEvent(new StorageEvent('storage', { key: 'garden-home' })); tab('plan'); document.querySelector('[data-key=level-ground]').click(); document.querySelector('.edit').click()""")
        ready('[data-key=shape-s1]')
        act("add('gutter')")
        ready('[data-key=shape-s1]')
        equal(act("return [...document.querySelectorAll('[data-key^=style-]')].map((c) => c.textContent)"), ['Gouttière', 'Descente de gouttière'])
        # All along the wall that is touched.
        act("tap(spot(4, 0.1))")
        equal(act("const [{ kind, style, x, y, width }] = all(); return [kind, style, x, y, width, $('.status strong').textContent]"), ['fence', 'gutter', 4, 0, 8, 'Gouttière'])
        act("press('Modifier', 'main')")
        equal(act("const f = $('dialog form').elements; return [f.style ?? null, f.width.value, f.height.value, f.depth.closest('.field').checkVisibility()]"), [None, '8', '2,5', False])
        act("press('Annuler'); add('gutter'); $('[data-key=style-downpipe]').click()")
        ready('.opening.gutter')
        act("tap(spot(6, 0.1))")
        equal(act("const [, { style, x, y }] = all(); return [style, Math.round(x), y, $('.status p').textContent.trim()]"), ['downpipe', 6, 0, 'Descente de gouttière'])
        act("press('Modifier', 'main')")
        equal(act("const f = $('dialog form').elements; return [f.width ?? null, f.angle ?? null, f.height.value]"), [None, None, '2,5'])
        # It is dragged along its gutter.
        act("press('Annuler'); drag(middle('.opening.downpipe circle'), spot(1, 0.3))")
        equal(act("const [, { x, y }] = all(); return [Math.round(x), y]"), [1, 0])
        act("history.back()")
        browser.wait("!document.querySelector('[data-key=tool-add]')", 'the drawing to be left')
        # A task about it is for the house and its roof.
        act("$('.opening.downpipe').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); press('Ajouter une tâche'); fill('name', 'Déboucher'); press('Enregistrer')")
        equal(act("const { tasks: [{ part, kind, areaId }] } = JSON.parse(localStorage['garden-home']); return [part.id === all()[1].id, kind, areaId]"), [True, 'roof', 'h'])
        act("if ($('dialog').open) press('Fermer'); turn()")
        browser.wait("document.querySelector('.model .fence.gutter')", 'the model to be drawn')
        equal(act("return [document.querySelectorAll('.model .gutter').length, document.querySelectorAll('.model .downpipe').length]"), [1, 1])
    finally:
        site.close()


def roofs(browser):
    """A roof over the whole house: its form, its slopes that turn, a task about it, and the model with it or without it."""
    site = static(ROOT / 'app')
    page, url = Page(browser), f'http://localhost:{site.port}/'
    act = lambda script: page.js(FINGERS + "const all = () => plan().shapes.filter((o) => o.kind === 'roof' && !o.deletedAt); const spot = (x, y) => { const box = $('[data-key=shape-s1]').getBoundingClientRect(); const at = canvas().getBoundingClientRect(); return [box.left - at.left + (x / 8) * box.width, box.top - at.top + (y / 6) * box.height]; }; " + script)  # noqa: E731
    ready = lambda selector: browser.wait(f"document.querySelector('{selector}')", f'{selector} to be drawn')  # noqa: E731
    try:
        page.open(url)
        page.js("tab('items'); $('#add').click(); fill('name', 'Banc'); press('Enregistrer')")
        page.js("""const home = JSON.parse(localStorage['garden-home']); const updatedAt = '2026-12-01T10:00:00.000Z';
          home.areas.push({ id: 'h', name: 'Maison', icon: 'house', updatedAt });
          home.plan = { levels: [['outside', null], ['ground', 0]].map(([id, floor]) => ({ id, name: '', floor, updatedAt })), shapes: [{ id: 's1', name: 'Salon', levelId: 'ground', kind: 'room', points: [[0, 0], [8, 0], [8, 6], [0, 6]], updatedAt }], openings: [] };
          localStorage['garden-home'] = JSON.stringify(home); dispatchEvent(new StorageEvent('storage', { key: 'garden-home' })); tab('plan'); document.querySelector('[data-key=level-ground]').click(); document.querySelector('.edit').click()""")
        ready('[data-key=shape-s1]')
        act("add('roof')")
        ready('[data-key=shape-s1]')
        act("tap(spot(4, 3))")
        # A flat one has no slope to type.
        equal(act("const { form, slope } = $('dialog form').elements; const shown = () => slope.closest('.field').checkVisibility(); const before = [form.value, slope.value, shown()]; form.value = 'flat'; form.dispatchEvent(new Event('change')); const flat = shown(); form.value = 'gable'; form.dispatchEvent(new Event('change')); return [...before, flat, shown()]"), ['gable', '35', True, False, True])
        act("press('Enregistrer')")
        equal(act("const [{ roof, points }] = all(); return [roof, points, $('.status strong').textContent, document.querySelectorAll('.roof .slope').length]"), [{'form': 'gable', 'slope': 35, 'side': 0}, [[-0.3, -0.3], [8.3, -0.3], [8.3, 6.3], [-0.3, 6.3]], 'Toit', 2])
        # The way its slopes go is chosen in the form, or turned with a button.
        act("press('Modifier', 'main')")
        equal(act("const { side, form } = $('dialog form').elements; const texts = () => [...side.options].map((o) => o.textContent); const two = texts(); const now = side.value; form.value = 'shed'; form.dispatchEvent(new Event('change')); const one = texts().length; form.value = 'hip'; form.dispatchEvent(new Event('change')); const shown = side.closest('.field').checkVisibility(); form.value = 'gable'; form.dispatchEvent(new Event('change')); return [two, now, one, shown, side.value]"), [['Vers le haut et le bas du plan', 'Vers la gauche et la droite du plan'], '0', 4, False, '0'])
        act("fill('side', '1'); press('Enregistrer')")
        equal(act("return [all()[0].roof.side, document.querySelectorAll('.roof .down').length]"), [1, 4])
        act("press('Tourner les pentes', 'main'); press('Tourner les pentes', 'main'); press('Tourner les pentes', 'main')")
        equal(act("return all()[0].roof.side"), 0)
        act("press('Tourner les pentes', 'main')")
        act("press('Modifier', 'main'); fill('form', 'hip'); fill('slope', '80'); press('Enregistrer')")
        equal(act("return [$('dialog [role=alert]').textContent, all()[0].roof]"), ['La pente doit être entre 0 et 75 degrés.', {'form': 'gable', 'slope': 35, 'side': 1}])
        act("fill('slope', '40'); press('Enregistrer')")
        equal(act("return [all()[0].roof, document.querySelectorAll('.roof .slope').length]"), [{'form': 'hip', 'slope': 40, 'side': 1}, 4])
        # The room under it can still be touched.
        act("tap(spot(2, 2))")
        equal(act("return $('.status strong').textContent"), 'Salon')
        act("history.back()")
        browser.wait("!document.querySelector('[data-key=tool-add]')", 'the drawing to be left')
        act("$('.canvas .roof').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); press('Ajouter une tâche'); fill('name', 'Démousser'); press('Enregistrer')")
        equal(act("const { tasks: [{ part, kind, areaId }] } = JSON.parse(localStorage['garden-home']); return [part.id === all()[0].id, kind, areaId]"), [True, 'roof', 'h'])
        # The model of a single level shows its rooms. The one of the whole house has its roof, which can be taken off.
        act("if ($('dialog').open) press('Fermer'); turn()")
        browser.wait("document.querySelector('.model .wall')", 'the model to be drawn')
        equal(act("return [document.querySelectorAll('.model .roof').length, $('[data-key=roofs]')]"), [0, None])
        act("press('Toute la maison', 'main')")
        ready('.model .roof')
        act("$('[data-key=roofs]').click()")
        browser.wait("document.querySelector('[data-key=roofs]').ariaPressed === 'false' && document.querySelector('.model .wall')", 'the roof to be taken off')
        equal(act("return document.querySelectorAll('.model .roof').length"), 0)
        act("$('[data-key=roofs]').click()")
        ready('.model .roof')
        # A terrace against the house has its own roof, which goes on from the one of the house: its walls stop under it.
        page.js("""const home = JSON.parse(localStorage['garden-home']); const updatedAt = '2026-12-01T10:00:00.000Z'; const [room] = home.plan.shapes; const roof = home.plan.shapes.find(({ kind }) => kind === 'roof'); roof.roof = { form: 'gable', slope: 30, side: 0 };
          home.plan.shapes.push({ ...room, id: 's2', name: 'Terrasse', levelId: 'outside', points: [[1, 6], [7, 6], [7, 9], [1, 9]], updatedAt });
          localStorage['garden-home'] = JSON.stringify(home); dispatchEvent(new StorageEvent('storage', { key: 'garden-home' })); $('[data-key=view-flat]').click(); $('[data-key=level-outside]').click(); $('.edit').click()""")
        ready('[data-key=shape-s2]')
        act("add('roof')")
        ready('[data-key=shape-s2]')
        act("tap(middle('[data-key=shape-s2]'))")
        equal(act("const { form, slope, side } = $('dialog form').elements; return [form.value, slope.value, side.selectedOptions[0].textContent]"), ['shed', '18', 'Vers le bas du plan'])
        act("press('Enregistrer')")
        equal(act("return [all().at(-1).roof, document.querySelectorAll('.roof .down').length]"), [{'form': 'shed', 'slope': 18, 'side': 2}, 2])
        act("history.back()")
        browser.wait("!document.querySelector('[data-key=tool-add]')", 'the drawing to be left')
        act("turn(); press('Toute la maison', 'main')")
        browser.wait("document.querySelectorAll('.model .roof').length === 2", 'both roofs to be drawn')
    finally:
        site.close()


def readable_plan(browser):
    """The items on the plan: their own icon, dots from afar, and names that cover nothing."""
    site = static(ROOT / 'app')
    page, url = Page(browser), f'http://localhost:{site.port}/'
    names = "const boxes = [...document.querySelectorAll('.canvas .name')].map((n) => [n.textContent, n.getBoundingClientRect()]); const covers = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1; const clashes = boxes.filter(([, a], i) => boxes.some(([, b], j) => i !== j && covers(a, b))).map(([n]) => n); const apart = () => { const all = [...document.querySelectorAll('.pin .disc')].map((d) => { const { left, top, width } = d.getBoundingClientRect(); return [left + width / 2, top + width / 2, Number(d.getAttribute('r'))]; }); return all.every(([x, y, r], i) => all.every(([u, v, q], j) => i === j || Math.hypot(u - x, v - y) >= r + q)); }; const discs = () => [...document.querySelectorAll('.pin .disc')].map((d) => Number(d.getAttribute('r'))); "
    try:
        page.open(url)
        # An icon is chosen in the form, and taken back.
        page.js("tab('items'); $('#add').click(); fill('name', 'Chaudière'); press('Enregistrer')")
        glyph = "document.querySelector('main .row svg path').getAttribute('d')"
        page.js(f"window.before = {glyph}; press('Chaudière', 'main'); press('Modifier'); $('dialog [value=boiler]').click(); press('Enregistrer')")
        equal(page.js(f"return [JSON.parse(localStorage['garden-home']).items[0].icon, {glyph} === window.before]"), ['boiler', False])
        page.js("$('dialog').close(); press('Chaudière', 'main'); press('Modifier')")
        equal(page.js("return $('dialog [name=icon]:checked').ariaLabel"), 'Chaudière')
        page.js("$('dialog [name=icon][value=\"\"]').click(); press('Enregistrer')")
        equal(page.js(f"return ['icon' in JSON.parse(localStorage['garden-home']).items[0], {glyph} === window.before]"), [False, True])

        # A room with items close to each other. One has something to do.
        page.js("$('dialog').close(); tab('plan'); press('Commencer le plan', 'main')")
        page.js("""const home = JSON.parse(localStorage['garden-home']); const [item] = home.items; const levelId = 'ground'; const { updatedAt } = item;
          home.plan.shapes = [['Salon', 0], ['Bain', 5]].map(([name, x]) => ({ id: name, levelId, kind: 'room', name, points: [[x, 0], [x + 5, 0], [x + 5, 4], [x, 4]], updatedAt }));
          home.items = [['Chaudière', 4.6, 1], ['Radiateur', 5.5, 1], ['Lampe', 5.6, 1.2], ['Aspirateur', 2.5, 2]].map(([name, x, y], i) => ({ ...item, id: i ? name : item.id, name, spot: { levelId, x, y } }));
          home.tasks = [{ id: 't', areaId: 'garden', itemId: item.id, name: 'Entretenir', notes: '', repeat: null, season: null, due: null, dueFrom: null, createdAt: updatedAt, updatedAt }];
          localStorage['garden-home'] = JSON.stringify(home);""")
        page.open(url)
        page.js("tab('plan'); press('Rez-de-chaussée1', 'main')")
        browser.wait("document.querySelector('.pin')", 'the items to be drawn')
        # From afar, they are a single number, with what is the most urgent. It lists them.
        page.js("for (let i = 0; i < 12; i++) $('[aria-label=Réduire]').click()")
        equal(page.js("return [...document.querySelectorAll('.pin')].map((p) => [p.ariaLabel, p.textContent, p.getAttribute('class')])"), [['4 éléments proches, À faire maintenant', '4', 'pin group now']])
        enter = "dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))"
        page.js(f"$('.pin.group').{enter}")
        equal(page.js("return [$('dialog h2').textContent, [...document.querySelectorAll('dialog .row .name')].map((n) => n.textContent).sort(), $('dialog small').textContent]"), ['4 éléments proches', ['Aspirateur', 'Chaudière', 'Lampe', 'Radiateur'], 'À faire maintenant'])
        page.js("press('Lampe')")
        equal(page.js("return $('dialog h2').textContent"), 'Lampe')
        page.js("$('dialog').close()")
        # Closer, no name covers another one, at any size, and they come apart. What is alone is a dot, then its icon and its name.
        seen = []
        for _ in range(15):
            page.js("$('[aria-label=Agrandir]').click()")
            equal(page.js(names + "return [clashes, apart()]"), [[], True])
            seen.append(page.js("return document.querySelectorAll('.pin.dot').length"))
        equal(any(seen), True)
        equal(page.js(names + "return [discs(), document.querySelectorAll('.pin.group').length]"), [[16, 16, 16, 16], 0])

        # At the same place, they never come apart by themselves: one is chosen in the list, then moved.
        page.js("const home = JSON.parse(localStorage['garden-home']); home.items.forEach((i) => { i.spot.x = 2; i.spot.y = 2; }); localStorage['garden-home'] = JSON.stringify(home)")
        page.open(url)
        page.js("tab('plan'); press('Rez-de-chaussée1', 'main'); $('.edit').click()")
        browser.wait("document.querySelector('.pin.group')", 'the number to be drawn')
        page.js(f"$('.pin.group').{enter}; press('Radiateur')")
        equal(page.js("return [[...document.querySelectorAll('.pin')].map((p) => p.ariaLabel), $('.status strong').textContent, $('.pin.selected .name').textContent]"), [['3 éléments proches, À faire maintenant', 'Radiateur'], 'Radiateur', 'Radiateur'])
        equal(page.js(names + 'return [clashes, apart()]'), [[], True])  # the others make room for it
        page.js("for (let i = 0; i < 15; i++) $('.pin.selected').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))")
        equal(page.js("return [JSON.parse(localStorage['garden-home']).items.find((i) => i.name === 'Radiateur').spot.x, $('.pin.group').textContent]"), [3.5, '3'])
    finally:
        site.close()


def imported_plan(browser):
    site = static(ROOT / 'app')
    page, url = Page(browser), f'http://localhost:{site.port}/'
    # Two rooms and a door, in millimeters. The file does not tell its unit.
    dxf = '\n'.join(map(str, [
        0, 'SECTION', 2, 'ENTITIES',
        *(value for x, y, u, v in [(0, 0, 7000, 0), (7000, 0, 7000, 3000), (7000, 3000, 0, 3000), (0, 3000, 0, 0), (4000, 0, 4000, 1000), (4000, 1900, 4000, 3000)]
          for value in (0, 'LINE', 8, 'Walls', 10, x, 20, y, 11, u, 21, v)),
        0, 'ARC', 8, 'Doors', 10, 4000, 20, 1000, 40, 900, 50, 0, 51, 90,
        0, 'TEXT', 8, 'Names', 10, 1000, 20, 1000, 1, 'Salon <b>', 0, 'ENDSEC', 0, 'EOF']))
    helpers = """
      Element.prototype.setPointerCapture = () => {};
      const plan = () => JSON.parse(localStorage['garden-home']).plan;
      const shapes = () => plan().shapes.filter((s) => !s.deletedAt);
      const box = () => $('[data-hit=block]').getBoundingClientRect();
      const choose = (text) => { const data = new DataTransfer(); data.items.add(new File([text], 'plan.dxf')); const input = $('main input[type=file]'); input.files = data.files; input.dispatchEvent(new Event('change')); };
      const finger = (type, x, y, pointerId = 1) => (document.elementFromPoint(x, y) ?? $('.canvas')).dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId, clientX: x, clientY: y }));
      const key = (name) => document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true }));
      const size = () => $('.status').textContent.match(/[\\d,]+ × [\\d,]+/)?.[0];
    """
    act = lambda script: page.js(helpers + script)  # noqa: E731
    shown = lambda: browser.wait("document.querySelector('[data-hit=block]')", 'the block to be shown')  # noqa: E731
    choose = f'choose({json.dumps(dxf)})'
    try:
        page.open(url)
        page.js("tab('plan'); press('Commencer le plan', 'main')")
        browser.wait("document.querySelector('.canvas')?.childNodes.length", 'the plan to be drawn')

        # A wrong file changes nothing.
        act("choose('hello')")
        browser.wait("document.querySelector('#toast')", 'the reason')
        equal(act("return [$('#toast').textContent.startsWith(\"Ce fichier n'est pas un plan DXF\"), $('[data-hit=block]'), shapes().length]"), [True, None, 0])

        # The block is shown, but not added. It is given up.
        act(choose)
        shown()
        equal(act("return [size(), $('.status').textContent.includes('vérifiez'), $('.status').textContent.startsWith('Pièces\u00a0: 2, portes et fenêtres\u00a0: 1.'), shapes().length, $('main b')]"), ['7 × 3', True, True, 0, None])
        act("press('Annuler', 'main')")
        equal(act("return [$('[data-hit=block]'), shapes().length]"), [None, 0])

        # Turned, measured, moved with a finger then with the keyboard.
        act(choose)
        shown()
        act("press('Tourner', 'main')")
        equal(act("return size()"), '3 × 7')
        act("press('Dimensions', 'main'); fill('width', '0'); press('Enregistrer')")
        equal(act("return [$('dialog').open, $('#toast').textContent]"), [True, "Cette dimension n'est pas valide."])
        act("fill('width', '6,0'); fill('angle', '-90'); press('Enregistrer')")
        equal(act("return [size(), $('.status').textContent.includes('vérifiez')]"), ['14 × 6', False])
        act("window.before = box().left; const { left, top, width, height } = box(); const [x, y] = [left + width / 4, top + height / 2]; finger('pointerdown', x, y); finger('pointermove', x + 20, y); finger('pointermove', x + 60, y); finger('pointerup', x + 60, y)")
        equal(act("return [Math.abs(box().left - window.before - 60) < 8, shapes().length]"), [True, 0])
        # A second finger puts it back where it was.
        act("window.before = box().left; const { left, top, width, height } = box(); const [x, y] = [left + width / 4, top + height / 2]; finger('pointerdown', x, y); finger('pointermove', x + 60, y); finger('pointerdown', x + 90, y, 2); finger('pointerup', x + 90, y, 2); finger('pointerup', x + 60, y)")
        equal(act("return Math.abs(box().left - window.before) < 1"), True)
        # Two fingers turn it and make it larger, but not the view. Its size is told once they are lifted. An interrupted gesture changes nothing.
        two = "const { left, top } = $('.canvas').getBoundingClientRect(); const at = (type, pointerId, x, y) => $('.canvas').dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId, clientX: left + x, clientY: top + y })); const scale = () => $('.scale').textContent + $('.scale i').style.width; "
        act(two + "window.view = scale(); at('pointerdown', 1, 100, 150); at('pointerdown', 2, 200, 150); at('pointermove', 1, 50, 150); at('pointermove', 2, 250, 150)")
        equal(act("return $('.measure text').textContent.startsWith('26,9')"), True)  # twice as large, less the 4% that are ignored
        act(two + "at('pointerup', 2, 250, 150); at('pointermove', 1, 20, 20); at('pointerup', 1, 20, 20)")
        equal(act(two + "return [size(), $('.measure'), scale() === window.view, shapes().length]"), ['26,9 × 11,53', None, True, 0])
        act(two + "at('pointerdown', 1, 100, 150); at('pointerdown', 2, 200, 150); at('pointermove', 2, 100, 250); at('pointercancel', 1, 100, 150); at('pointercancel', 2, 100, 250)")
        equal(act("return size()"), '26,9 × 11,53')
        act(two + "at('pointerdown', 1, 100, 150); at('pointerdown', 2, 200, 150); at('pointermove', 2, 100, 250); at('pointerup', 1, 100, 150); at('pointerup', 2, 100, 250)")
        equal(act("return size() === '26,9 × 11,53'"), False)
        act("press('Dimensions', 'main'); fill('angle', '-87'); press('Enregistrer'); press('Dimensions', 'main'); fill('width', '14'); press('Enregistrer')")
        equal(act("return size()"), '14 × 6')
        act("window.before = box().left; $('[data-hit=block]').focus(); for (let i = 0; i < 10; i++) key('ArrowRight')")
        equal(act("return [box().left > window.before + 5, document.activeElement.dataset.hit]"), [True, 'block'])

        # Added as a whole, it is like what is drawn by hand, and undone at once.
        act("press('Ajouter', 'main')")
        equal(act("return [$('[data-hit=block]'), shapes().map((s) => s.name).sort(), plan().openings.map((o) => [o.kind, o.width]), document.querySelectorAll('[data-hit=shape]').length]"), [None, ['', 'Salon <b>'], [['door', 1.8]], 2])
        act("$('[data-hit=shape]').focus(); key('Enter')")
        equal(act("return document.querySelectorAll('[data-hit=corner]').length"), 4)
        act("$('[data-key=tool-undo]').click()")
        equal(act("return [shapes().length, plan().openings.filter((o) => !o.deletedAt).length]"), [0, 0])
        act("$('[data-key=tool-redo]').click()")
        # A second one goes beside the first. Leaving the screen gives it up.
        act(choose)
        shown()
        equal(act("return box().left > Math.max(...[...document.querySelectorAll('[data-hit=shape]')].map((s) => s.getBoundingClientRect().right)) - 4"), True)
        page.js('history.back()')
        browser.wait("document.querySelector('#title').textContent === 'Plan'", 'the plan to look at')
        equal(act("return [$('[data-hit=block]'), shapes().length]"), [None, 2])
    finally:
        site.close()


def linked_shapes(browser):
    """A pool and its terrace: turned, linked, moved together, then separated."""
    site = static(ROOT / 'app')
    page, url = Page(browser), f'http://localhost:{site.port}/'
    helpers = """
      Element.prototype.setPointerCapture = () => {};
      const shapes = () => JSON.parse(localStorage['garden-home']).plan.shapes.filter((s) => !s.deletedAt);
      const size = (name) => { const { points } = shapes().find((s) => s.name === name); return [0, 1].map((axis) => Math.round((Math.max(...points.map((p) => p[axis])) - Math.min(...points.map((p) => p[axis]))) * 100) / 100); };
      const left = (name) => Math.min(...shapes().find((s) => s.name === name).points.map((p) => p[0]));
      const on = (name) => [...document.querySelectorAll('[data-hit=shape]')].find((s) => s.ariaLabel.startsWith(name));
      const key = (node, name) => node.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true }));
      // Once down, the finger stays on the canvas, even over a button: this is what capturing it does in a real gesture.
      const finger = (type, x, y) => ((type === 'pointerdown' && document.elementFromPoint(x, y)) || $('.canvas')).dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, clientX: x, clientY: y }));
      const middle = (node) => { const { left, top, width, height } = node.getBoundingClientRect(); return [left + width / 2, top + height / 2]; };
    """
    act = lambda script: page.js(helpers + script)  # noqa: E731
    try:
        page.open(url)
        page.js("tab('plan'); press('Commencer le plan', 'main')")
        browser.wait("document.querySelector('.canvas')?.childNodes.length", 'the plan to be drawn')
        act("add('zone'); press('Piscine', 'main'); key($('.canvas'), 'Enter'); fill('name', 'Piscine'); fill('width', '4'); fill('height', '2'); press('Enregistrer')")
        equal(act("return shapes()[0].kind"), 'pool')  # chosen before drawing
        # Alone, there is nothing to link it to.
        equal(act("return [...document.querySelectorAll('.over button')].map((b) => b.textContent)"), ['Tourner'])
        act("press('Tourner', 'main')")
        equal(act("return size('Piscine')"), [2, 4])
        # By an exact angle: the size in the form does not change.
        act("press('Modifier', 'main'); fill('angle', 'x'); press('Enregistrer')")
        equal(act("return [$('dialog').open, $('#toast').textContent]"), [True, "Cet angle n'est pas valide."])
        act("fill('angle', '30'); press('Enregistrer'); press('Modifier', 'main')")
        equal(act("const f = $('dialog form').elements; return [f.width.value, f.height.value, f.angle.value].map((v) => Math.round(Number(v.replace(',', '.'))))"), [2, 4, 0])
        act("press('Annuler'); $('[data-key=tool-undo]').click()")
        equal(act("return size('Piscine')"), [2, 4])
        # With a finger, a quarter of a circle around the middle of the shape, wherever there was room for the handle.
        act("const [x, y] = middle($('.turner')), [u, v] = middle(on('Piscine')); const [a, b] = [u - (y - v), v + (x - u)]; finger('pointerdown', x, y); finger('pointermove', (x + a) / 2, (y + b) / 2); finger('pointermove', a, b); finger('pointerup', a, b)")
        equal(act("return [size('Piscine'), Boolean($('.turner'))]"), [[4, 2], True])

        act("add('zone'); key($('.canvas'), 'Enter'); fill('name', 'Terrasse'); fill('width', '6'); fill('height', '4'); fill('angle', '90'); press('Enregistrer')")
        equal(act("return size('Terrasse')"), [4, 6])  # turned as soon as it is drawn
        act("press('Tourner', 'main')")
        # A side: its exact length, then its angle with the one before. A mistake is said, and the form stays.
        lengths = "return [...document.querySelectorAll('.side')].map((s) => s.textContent)"
        equal(act(lengths), ['6\u00a0m', '4\u00a0m', '6\u00a0m', '4\u00a0m'])
        act("key($('[data-key=side-0]'), 'Enter')")
        equal(act("const f = $('dialog form').elements; return [$('dialog h2').textContent, f.namedItem('length').value, f.corner.value]"), ['Côté 1', '6', '90'])
        act("$('dialog form').elements.namedItem('length').value = '0'; press('Enregistrer')")
        equal(act("return [$('dialog').open, $('#toast').textContent]"), [True, "Cette dimension n'est pas valide."])
        act("$('dialog form').elements.namedItem('length').value = '6,25'; press('Enregistrer')")
        equal(act("return size('Terrasse')"), [6.25, 4])
        act("key($('[data-key=side-0]'), 'Enter'); $('dialog form').elements.corner.value = '100'; press('Enregistrer'); key($('[data-key=side-0]'), 'Enter')")
        equal(act("return $('dialog form').elements.corner.value"), '100')
        act("press('Annuler'); $('[data-key=tool-undo]').click(); $('[data-key=tool-undo]').click()")
        equal(act("return size('Terrasse')"), [6, 4])
        # Giving up, then linking.
        act("press('Associer', 'main')")
        equal(act("return [$('.status').textContent, $('.corner')]"), [' Touchez ce qui doit bouger avec «\u00a0Terrasse\u00a0».Annuler', None])
        act("press('Annuler', 'main')")
        equal(act("return [$('.linked'), Boolean($('.corner'))]"), [None, True])
        act("press('Associer', 'main'); key(on('Piscine'), 'Enter')")
        equal(act("return [on('Piscine').classList.contains('linked'), on('Terrasse').classList.contains('selected'), [...document.querySelectorAll('.over button')].map((b) => b.textContent)]"), [True, True, ['Tourner', 'Dissocier']])
        move = "window.before = [left('Piscine'), left('Terrasse')]; on('Terrasse').focus(); for (let i = 0; i < 3; i++) key(document.activeElement, 'ArrowRight')"
        moved = "return [left('Piscine') - window.before[0], left('Terrasse') - window.before[1]].map((d) => Math.round(d * 10))"
        act(move)
        equal(act(moved), [3, 3])
        act("press('Tourner', 'main')")
        equal(act("return [size('Piscine'), size('Terrasse')]"), [[2, 4], [4, 6]])

        # Still linked the next time. Then separated, and this too is undone.
        page.open(url)
        page.js("tab('plan'); $('.edit').click(); press('Rez-de-chaussée', 'main')")
        browser.wait("document.querySelector('[data-hit=shape]')", 'the plan to be drawn')
        act("key(on('Terrasse'), 'Enter'); press('Dissocier', 'main')")
        equal(act("return shapes().map((s) => 'group' in s)"), [False, False])
        act(move)
        equal(act(moved), [0, 3])
        act("$('[data-key=tool-undo]').click(); $('[data-key=tool-undo]').click(); $('[data-key=tool-undo]').click(); $('[data-key=tool-undo]').click()")
        equal(act("return shapes().map((s) => 'group' in s)"), [True, True])
    finally:
        site.close()


def background_picture(browser):
    """A picture under the plan: measured, moved, kept on the device only, then deleted, alone or with its level."""
    site = static(ROOT / 'app')
    page, url = Page(browser), f'http://localhost:{site.port}/'
    helpers = """
      Element.prototype.setPointerCapture = () => {};
      const canvas = () => $('.canvas');
      const finger = (type, x, y) => { const { left, top } = canvas().getBoundingClientRect(); canvas().dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, clientX: left + x, clientY: top + y })); };
      const tap = (x, y) => { finger('pointerdown', x, y); finger('pointerup', x, y); };
      const open = (text) => { $('[data-key=tool-import]').click(); press(text); };
      const give = (blob, name) => { const data = new DataTransfer(); data.items.add(new File([blob], name)); const input = $('main input[accept]'); input.files = data.files; input.dispatchEvent(new Event('change')); };
      const meter = () => { const { width } = $('.scale i').getBoundingClientRect(); return width / Number($('.scale').textContent.replace(/[^0-9,]/g, '').replace(',', '.')); };
      // The red part of the picture, as it is seen: its left side, its top and its width, in pixels of the screen.
      const red = () => { const p = $('.picture'); if (!p) return null; const { data, width, height } = p.getContext('2d').getImageData(0, 0, p.width, p.height); const ratio = width / p.getBoundingClientRect().width; let [l, t, r] = [width, height, -1];
        for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) { const i = (y * width + x) * 4; if (data[i + 3] > 60 && data[i] > 150 && data[i + 1] < 100) { l = Math.min(l, x); t = Math.min(t, y); r = Math.max(r, x); } }
        return r < 0 ? null : [l, t, r - l + 1].map((v) => v / ratio); };
    """
    act = lambda script: page.js(helpers + script)  # noqa: E731
    near = lambda found, wanted: equal([abs(a - b) < 3 for a, b in zip(found, wanted, strict=True)], [True] * len(wanted))  # noqa: E731
    try:
        page.open(url)
        page.js("tab('plan'); press('Commencer le plan', 'main')")
        browser.wait("document.querySelector('.canvas')?.childNodes.length", 'the plan to be drawn')
        act("window.home = localStorage['garden-home']; give('hello', 'photo.jpg')")
        browser.wait("document.querySelector('#toast')", 'the reason')
        equal(act("return [$('#toast').textContent.startsWith('Cette image ne peut pas être lue'), $('.picture')]"), [True, None])

        # White, with a red square in the middle: a quarter of its width.
        page.js("""const c = document.createElement('canvas'); c.width = 400; c.height = 300; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 400, 300); g.fillStyle = '#f00'; g.fillRect(150, 100, 100, 100);
          c.toBlob((blob) => { window.photo = blob; });""")
        browser.wait('window.photo', 'the picture to be made')
        act("give(window.photo, 'photo.png')")
        browser.wait("document.querySelector('.picture')", 'the picture to be shown')
        equal(act("return $('.status').textContent.startsWith('Touchez deux points')"), True)

        # The square is told to be 5 m wide: it was 10 m.
        act("const [x, y, w] = red(); tap(x, y); tap(x + 3, y); tap(x + w, y)")
        equal(act("return [$('dialog').open, document.querySelectorAll('.target').length]"), [True, 2])
        act("fill('distance', '0'); press('Enregistrer')")
        equal(act("return [$('dialog').open, $('#toast').textContent]"), [True, "Cette dimension n'est pas valide."])
        act("fill('distance', '5'); press('Enregistrer')")
        near(act('return [red()[2] / meter() * 10]'), [50])
        equal(act("return [$('.target'), $('.status').textContent.startsWith('Un doigt déplace')]"), [None, True])

        # Moved with a finger, and nothing is drawn.
        act("window.was = red(); finger('pointerdown', 100, 80); finger('pointermove', 115, 90); finger('pointermove', 130, 100); finger('pointerup', 130, 100)")
        near(act('return red()'), act('const [x, y, w] = window.was; return [x + 30, y + 20, w]'))
        equal(act("press('Terminer', 'main'); return [localStorage['garden-home'] === window.home, Boolean($('.picture')), $('.canvas').classList.contains('over-picture')]"), [True, True, True])

        # Two fingers turn it and make it larger, but not the view. Once a third one comes or one is lifted, nothing more changes.
        two = """const touch = (type, id, x, y) => { const { left, top } = canvas().getBoundingClientRect(); canvas().dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: id, clientX: left + x, clientY: top + y })); };
          const kept = () => new Promise((done) => { const open = indexedDB.open('garden-home-pictures', 1); open.onsuccess = () => { const all = open.result.transaction('pictures').objectStore('pictures').getAll(); all.onsuccess = () => { open.result.close(); done(all.result[0]); }; }; });
          """
        kept = lambda: page.browser.js_async(two + 'const done = arguments[arguments.length - 1]; kept().then(({ x, y, angle, scale }) => done([x, y, angle, scale]))')  # noqa: E731
        act("open(\"Régler l'image de fond\")")
        before, meter = kept(), act('return meter()')
        act(two + "touch('pointerdown', 1, 100, 200); touch('pointerdown', 2, 200, 200); touch('pointermove', 1, 150, 150); touch('pointermove', 2, 150, 350); touch('pointerup', 2, 150, 350); touch('pointermove', 1, 20, 20); touch('pointerup', 1, 20, 20)")
        after = kept()
        near([after[2], after[3] / before[3] * 100, act('return meter()')], [before[2] + 87, 192, meter])
        act(two + "touch('pointerdown', 1, 100, 200); touch('pointerdown', 2, 200, 200); touch('pointermove', 2, 300, 200); touch('pointercancel', 1, 100, 200); touch('pointercancel', 2, 300, 200)")
        equal(kept(), after)
        # Put back as it was, upright and with its measure.
        act("press('Aspect', 'main'); fill('angle', '-87'); press('Enregistrer')")
        act(two + "touch('pointerdown', 1, 50, 200); touch('pointerdown', 2, 250, 200); touch('pointermove', 1, 96, 200); touch('pointermove', 2, 200, 200); touch('pointerup', 1, 96, 200); touch('pointerup', 2, 200, 200)")
        near([kept()[3] / before[3] * 100], [104])
        act("$('.stage [aria-label^=Tout]').click()")
        act("press('Mesurer', 'main'); const [x, y, w] = red(); tap(x, y); tap(x + w, y); fill('distance', '5'); press('Enregistrer')")
        now = kept()
        act(f"const [x, y] = [{before[0] - now[0]}, {before[1] - now[1]}].map((v) => v * meter()); finger('pointerdown', 150, 200); finger('pointermove', 150 + x / 2, 200 + y / 2); finger('pointermove', 150 + x, 200 + y); finger('pointerup', 150 + x, 200 + y)")
        near([value * 100 for value in kept()[:2]], [value * 100 for value in before[:2]])
        act("press('Terminer', 'main')")

        # Still there the next time, where it was put. Not on another level, nor when the plan is only looked at.
        page.open(url)
        page.js("tab('plan')")
        equal(act("return $('.picture')"), None)
        page.js("$('.edit').click(); press('Rez-de-chaussée', 'main')")
        browser.wait("document.querySelector('.picture')", 'the picture to be read again')
        near(act('return [red()[2] / meter() * 10]'), [50])
        page.js("press('Extérieur', 'main')")
        equal(act("return $('.picture')"), None)
        page.js("press('Rez-de-chaussée', 'main')")

        # Hidden, then deleted.
        act("open(\"Régler l'image de fond\"); press('Aspect', 'main'); fill('opacity', '0'); press('Enregistrer')")
        equal(act("return [red(), $('.canvas').classList.contains('over-picture')]"), [None, False])
        act("press('Supprimer', 'main'); press('Supprimer')")
        browser.wait("!document.querySelector('.picture')", 'the picture to be deleted')
        page.open(url)
        page.js("tab('plan'); $('.edit').click(); press('Rez-de-chaussée', 'main'); $('[data-key=tool-import]').click()")
        equal(act("return $('dialog').textContent.includes('Régler')"), False)

        # The one of a deleted level comes back with "undo", and is only erased when the app is opened again.
        look = "window.look = () => { window.kept = null; const open = indexedDB.open('garden-home-pictures', 1); open.onsuccess = () => { const all = open.result.transaction('pictures').objectStore('pictures').getAllKeys(); all.onsuccess = () => { window.kept = all.result.join(); open.result.close(); }; }; };"
        page.js(look + """const c = document.createElement('canvas'); c.width = 40; c.height = 30; c.getContext('2d').fillRect(0, 0, 40, 30); c.toBlob((blob) => { window.photo = blob; });""")
        browser.wait('window.photo', 'the picture to be made again')
        act("$('dialog').close(); give(window.photo, 'photo.png')")
        browser.wait("document.querySelector('.picture')", 'the picture to be shown again')
        act("press('Terminer', 'main'); press('Niveaux', 'main'); press('Rez-de-chaussée'); press('Supprimer le niveau'); press('Supprimer')")
        equal(act("return $('.picture')"), None)
        act("$('[data-key=tool-undo]').click(); press('Rez-de-chaussée', 'main')")
        browser.wait("document.querySelector('.picture')", 'the picture to come back with its level')
        act("press('Niveaux', 'main'); press('Rez-de-chaussée'); press('Supprimer le niveau'); press('Supprimer'); look()")
        browser.wait('window.kept !== null', 'the pictures to be listed')
        equal(page.js('return window.kept'), 'ground')
        page.open(url)
        page.js(look + 'setInterval(look, 200)')
        browser.wait("window.kept === ''", 'the picture to be erased')
    finally:
        site.close()


def problems(browser):
    """What is wrong is reported, seen on the first screen and on the plan, then solved."""
    site = static(ROOT / 'app')
    page, url = Page(browser), f'http://localhost:{site.port}/'
    try:
        page.open(url)
        saved = lambda: page.js("return JSON.parse(localStorage['garden-home']).problems.filter((p) => !p.deletedAt).map((p) => [p.name, p.action, p.priority, p.solved !== null])")  # noqa: E731
        # Without any task or item.
        page.js("press('Signaler un problème', 'main'); fill('name', 'Clôture <b>'); fill('action', 'watch'); press('Enregistrer')")
        equal(page.js("return [$('main .section').textContent, $('main .problem .name').textContent, $('main b')]"), ['Problèmes', 'Clôture <b>', None])

        # About an item, from its page: the one with the highest priority comes first.
        page.js("tab('items'); $('#add').click(); fill('name', 'Pompe'); press('Enregistrer'); press('Pompe', 'main'); press('Signaler un problème')")
        page.js("fill('name', 'Fuite'); fill('action', 'watch'); fill('priority', 'high'); fill('since', '2026-01-05'); fill('notes', 'Au raccord'); press('Enregistrer')")
        page.js("tab('tasks')")
        equal(page.js("return [...document.querySelectorAll('main .problem .name')].map((n) => n.textContent)"), ['Fuite', 'Clôture <b>'])
        equal(page.js("return [$('main .of-item:has(.problem) .item-title').textContent === 'Pompe' && $('main .problem small').textContent.startsWith('À surveiller · '), $('main .problem .mark').textContent]"), [True, 'Priorité haute'])

        # A task is made from it, with its name and its subject.
        page.js("press('Fuite', 'main'); press('Créer une tâche')")
        equal(page.js("return [$('dialog [name=name]').value, $('dialog [name=subject]').selectedOptions[0].textContent]"), ['Fuite', 'Jardin › Pompe'])
        page.js("fill('name', 'Changer le joint'); press('Enregistrer')")

        # Solved from the page of the item, then undone, then solved again: it is in the journal, and can come back.
        # Nothing is solved before the day is confirmed, and cancelling comes back to the page of the item.
        page.js("tab('items'); press('Pompe', 'main'); $('dialog .problem .done').click()")
        equal(page.js("const day = $('dialog [name=solved]'); const shown = [$('dialog h2').textContent, day.value === day.max, Boolean(day.min)]; press('Annuler'); return [...shown, $('dialog h2').textContent, Boolean($('dialog .problem'))]"), ['Fuite', True, True, 'Pompe', True])
        page.js("$('dialog .problem .done').click(); press('C\\'est résolu')")
        equal(page.js("return [$('dialog .problem'), $('dialog').textContent.includes('Problème résolu')]"), [None, True])
        page.js("press('Annuler', '#toast')")
        equal(page.js("return [Boolean($('dialog .problem')), $('dialog').textContent.includes('Problème résolu')]"), [True, False])
        page.js("$('dialog .problem .done').click(); press('C\\'est résolu'); press('Fermer'); tab('journal'); press('Fuite', 'main')")
        equal(page.js("return $('dialog dl').textContent.includes('Au raccord')"), True)
        equal(saved(), [['Clôture <b>', 'watch', 'normal', False], ['Fuite', 'watch', 'high', True]])
        page.js("press('Le problème est revenu'); tab('tasks')")
        equal(page.js("return document.querySelectorAll('main .problem').length"), 2)

        # On the plan: put there from its page, then another one reported in a room.
        page.js("tab('plan'); press('Commencer le plan', 'main')")
        ready = lambda: browser.wait("document.querySelector('.canvas')?.childNodes.length", 'the plan to be drawn')  # noqa: E731
        ready()
        enter = "dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))"
        page.js(f"add('room'); $('.canvas').{enter}; press('Enregistrer')")
        page.js('history.back()')
        browser.wait("document.querySelector('#title').textContent === 'Plan'", 'the plan to look at')
        page.js("tab('tasks'); press('Clôture <b>', 'main'); press('Placer sur le plan')")
        ready()
        page.js(f"$('.canvas').{enter}")
        page.js('history.back()')  # where the problem was opened from
        browser.wait("document.querySelector('#title').textContent === 'À faire'", 'the tasks')
        page.js("tab('plan')")
        ready()
        equal(page.js("return [$('.pin').getAttribute('aria-label'), $('[data-key=only-problem]').textContent]"), ['Clôture <b>, Problème', 'Problèmes (1)'])
        # With the keyboard, it is put in the room that has the focus, even out of the middle of the view.
        page.js("const canvas = $('.canvas'); for (let i = 0; i < 6; i++) canvas.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))")
        page.js(f"$('[data-hit=shape]').{enter}; press('Signaler un problème'); fill('name', 'Fissure'); press('Enregistrer')")
        equal(page.js("const home = JSON.parse(localStorage['garden-home']); const { x, y } = home.problems.find((p) => p.name === 'Fissure').spot; const [[a, b], , [c, d]] = home.plan.shapes[0].points; return x > a && x < c && y > b && y < d"), True)
        equal(page.js("return [document.querySelectorAll('.pin.alone').length, $('main .chip .count').textContent]"), [2, '2'])
        page.js(f"[...document.querySelectorAll('.pin')].find((p) => p.ariaLabel.startsWith('Fissure')).{enter}; press('C\\'est résolu'); press('C\\'est résolu')")
        equal(page.js("return document.querySelectorAll('.pin').length"), 1)

        # Deleting the item says that its problem goes with it. What is left is still there the next time.
        page.js("tab('items'); press('Pompe', 'main'); press('Supprimer')")
        equal(page.js("const text = $('dialog .message').textContent; press('Supprimer'); return text"), 'Supprimer «\u00a0Pompe\u00a0» ? Ses tâches seront aussi supprimées (1). Ses problèmes non résolus seront aussi supprimés (1).')
        page.open(url)
        equal(saved(), [['Clôture <b>', 'watch', 'normal', False], ['Fissure', 'repair', 'normal', True]])
        equal(page.js("return document.querySelectorAll('main .problem').length"), 1)
    finally:
        site.close()


def model(browser):
    """The plan as a model: turned, moved and zoomed with the fingers, one level or all of them, and touched like the plan."""
    site = static(ROOT / 'app')
    page, url = Page(browser), f'http://localhost:{site.port}/'
    act = lambda script: page.js(FINGERS + """
      const data = () => JSON.parse(localStorage['garden-home']); const key = (name) => $(`[data-key=${name}]`);
      const walls = () => [...document.querySelectorAll('.wall')]; const at = (node) => node.getAttribute('points') ?? node.getAttribute('d') ?? node.getAttribute('transform');
      const hidden = () => walls().filter((wall) => wall.classList.contains('front')).length; const across = () => key('shape-s1').getBoundingClientRect().width;
      const press3 = (name, shiftKey = false) => canvas().dispatchEvent(new KeyboardEvent('keydown', { key: name, shiftKey, bubbles: true }));
      """ + script)  # noqa: E731
    ready = lambda what='.wall': browser.wait(f"document.querySelector('{what}')", 'the model to be drawn')  # noqa: E731
    try:
        page.open(url)
        page.js("tab('items'); $('#add').click(); fill('name', 'Chaudière'); press('Enregistrer')")
        page.js("""const home = JSON.parse(localStorage['garden-home']); const updatedAt = '2026-12-01T10:00:00.000Z';
          const box = (id, name, levelId, kind, x, y, w, h) => ({ id, name, levelId, kind, points: [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], updatedAt });
          home.plan = { levels: [['outside', null], ['ground', 0], ['up', 1]].map(([id, floor]) => ({ id, name: id === 'up' ? 'Étage' : '', floor, updatedAt })),
            shapes: [box('l1', '', 'outside', 'lawn', -3, -3, 14, 12), box('s1', 'Salon', 'ground', 'room', 0, 0, 6, 5), box('u1', 'Bureau', 'up', 'room', 0, 0, 6, 5)],
            openings: [{ id: 'w1', levelId: 'ground', kind: 'window', x: 1.5, y: 0, angle: 0, width: 1.4, updatedAt }] };
          home.items[0].spot = { levelId: 'ground', x: 4.5, y: 3.5 };
          localStorage['garden-home'] = JSON.stringify(home); dispatchEvent(new StorageEvent('storage', { key: 'garden-home' })); tab('plan'); document.querySelector('[data-key=level-ground]').click()""")
        ready('[data-key=shape-s1]')
        saved = page.js("return localStorage['garden-home']")
        equal(act("return [walls().length, [...document.querySelectorAll('.views button')].map((b) => [b.textContent, b.ariaLabel, b.ariaPressed]), key('level-whole')]"), [0, [['Liste', 'Liste', 'false'], ['2D', 'Voir en 2D', 'true'], ['3D', 'Voir en 3D', 'false']], None])
        act("turn()")
        ready()
        # Two of the four walls hide the room: they are seen through, and touched through.
        equal(act("return [walls().length, hidden(), document.querySelectorAll('.glass').length, key('view-model').ariaPressed, document.querySelectorAll('[data-hit=item]').length]"), [4, 2, 1, 'true', 1])

        # Turned with a finger, or the arrows. Seen from above, no wall is in front of the room.
        act("window.before = at(key('shape-s1')); drag([60, 60], [120, 60])")
        equal(act("return at(key('shape-s1')) !== window.before"), True)
        act("window.before = at(key('shape-s1')); press3('ArrowLeft'); press3('ArrowRight')")
        equal(act("return at(key('shape-s1')) === window.before"), True)
        # Moved with two fingers, which also zoom.
        act("window.before = [across(), ...middle('[data-key=shape-s1]')]; finger('pointerdown', [100, 200], 1); finger('pointerdown', [200, 200], 2); finger('pointermove', [140, 200], 1); finger('pointermove', [240, 200], 2); finger('pointerup', [140, 200], 1); finger('pointerup', [240, 200], 2)")
        equal(act("return [Math.abs(across() - window.before[0]) < 2, Math.round(middle('[data-key=shape-s1]')[0] - window.before[1]), $('dialog').open]"), [True, 40, False])
        act("window.before = across(); finger('pointerdown', [100, 200], 1); finger('pointerdown', [200, 200], 2); finger('pointermove', [300, 200], 2); finger('pointerup', [100, 200], 1); finger('pointerup', [300, 200], 2)")
        equal(act("return Math.round(10 * across() / window.before)"), 20)
        act("$('.stage .group button:nth-child(3)').click()")

        # A wall, a window, an item and a room open what they open on the plan.
        act("const wall = walls().find((one) => one.dataset.id === JSON.stringify(['s1', 0])) ?? walls().find((one) => one.dataset.hit); window.wall = Number(JSON.parse(wall.dataset.id)[1]) + 1; const { left, top } = canvas().getBoundingClientRect(); const box = wall.getBoundingClientRect(); wall.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1, clientX: box.left + box.width / 2, clientY: box.top + box.height / 2 })); finger('pointerup', [box.left + box.width / 2 - left, box.top + box.height / 2 - top])")
        equal(act("return $('dialog h2').textContent === `Mur ${window.wall} (Salon)`"), True)
        act("press('Ajouter une tâche'); fill('name', 'Repeindre'); press('Enregistrer')")
        ready()
        act("$('.stage .group button').click()")  # closer: it is then apart from the item
        equal(act("const [{ part }] = data().tasks; return [part.id, part.side + 1 === window.wall, Math.abs(part.at - 0.5) < 0.02, document.querySelectorAll('[data-hit=part]').length]"), ['s1', True, True, 1])
        act("key('opening-w1').focus(); key('opening-w1').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))")
        equal(act("return $('dialog h2').textContent"), 'Fenêtre (Salon)')
        act("press('Fermer')")
        ready()
        act("tap(middle('[data-hit=item] .disc'))")
        equal(act("return $('dialog h2').textContent"), 'Chaudière')
        act("press('Fermer')")
        ready()

        # The whole house, then only the outside, where the house is one thing.
        act("key('level-whole').click()")
        ready('[data-key=shape-u1]')
        equal(act("return [walls().length, [...document.querySelectorAll('[data-hit=shape]')].map((s) => s.dataset.id), key('level-whole').ariaPressed, key('level-ground').ariaPressed]"), [8, ['l1', 's1', 'u1'], 'true', 'false'])
        act("key('shape-u1').focus(); key('shape-u1').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))")
        equal(act("return $('dialog h2').textContent"), 'Bureau')
        act("press('Fermer'); key('level-outside').click()")
        ready('.model [data-hit=house]')
        act("const house = $('.model g[data-hit=house]'); house.focus(); house.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))")
        ready('[data-key=shape-s1]')
        equal(act("return key('level-ground').ariaPressed"), 'true')

        # What is looked for from its page is in the middle.
        act("tab('items'); press('Chaudière', 'main'); press('Voir sur le plan')")
        ready('.pin.selected')
        equal(act("const [x, y] = middle('.pin.selected .disc'); const { width, height } = canvas().getBoundingClientRect(); return [Math.abs(x - width / 2) < 2, Math.abs(y - height / 2) < 2, Boolean($('.model'))]"), [True, True, True])
        # It stays selected when the screen is drawn again, until something else is touched.
        act("key('only-late').click(); key('only-late').click()")
        equal(act("return document.querySelectorAll('.pin.selected').length"), 1)
        act("tap([8, 8])")
        equal(act("return document.querySelectorAll('.pin.selected').length"), 0)
        # Drawing is done from above, and looking changes nothing.
        act("press('Modifier', 'main')")
        ready('[data-key=tool-select]')
        equal(act("return [walls().length, $('.views')]"), [0, None])
        act("$('#back').click()")
        ready()
        act("turn()")
        ready('[data-key=shape-s1]')
        before, after = json.loads(saved), json.loads(page.js("return localStorage['garden-home']"))
        equal([after['plan'] == before['plan'], after['items'] == before['items'], act("return walls().length")], [True, True, 0])

        # A door between two rooms opens from both of them. With the keyboard, what is reported from a room is in it.
        put = "const put = (shapes, openings = []) => { const home = data(); const updatedAt = '2026-12-03T10:00:00.000Z'; home.plan.shapes.push(...shapes.map(([id, name, levelId, x, y, w, h]) => ({ id, name, levelId, kind: 'room', points: [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], updatedAt }))); home.plan.openings.push(...openings.map((one) => ({ ...one, updatedAt }))); localStorage['garden-home'] = JSON.stringify(home); dispatchEvent(new StorageEvent('storage', { key: 'garden-home' })); };"
        act("turn()")
        ready()
        act(put + "put([['k1', 'Cuisine', 'ground', 0, 5, 3, 3], ['h1', 'Abri', 'outside', 0, 8.5, 3, 2]], [{ id: 'd1', levelId: 'ground', kind: 'door', x: 1.5, y: 5, angle: 0, width: 0.9 }])")
        ready('[data-key=shape-k1]')
        act("$('#toast')?.remove(); for (let i = 0; i < 2; i++) $('.stage .group button').click(); tap(middle('[data-key=opening-d1]'))")
        equal(act("return $('dialog h2').textContent"), 'Porte (Salon, Cuisine)')
        act("press('Fermer')")
        ready()
        act("key('shape-k1').focus(); key('shape-k1').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); press('Signaler un problème'); fill('name', 'Fuite'); press('Enregistrer')")
        ready()
        equal(act("const { spot: { levelId, x, y } } = data().problems[0]; return [levelId, x > 0 && x < 3, y > 5 && y < 8]"), ['ground', True, True])
        # The wall between two rooms does not hide the one behind, whichever room it is drawn for.
        equal(act("return ['k1', 's1'].map((id) => walls().filter((one) => one.dataset.id === JSON.stringify([id, id === 'k1' ? 0 : 2])).length)"), [0, 0])
        # The focus follows a pin that is put with others, from afar, and comes back out of them, from close.
        equal(act("$('.pin').focus(); const seen = []; for (let i = 0; i < 40; i++) { $(`.stage .group button:nth-child(${i < 15 ? 2 : 1})`).click(); document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true })); if (i === 14 || i === 39) seen.push(document.activeElement.classList.contains('group') ? 'group' : document.activeElement.classList.contains('pin') ? 'pin' : document.activeElement.tagName); } return seen"), ['group', 'pin'])
        act("$('.stage .group button:nth-child(3)').click()")
        equal(act("window.failed = 0; addEventListener('error', () => { window.failed += 1; }); canvas().focus(); press3('ArrowLeft'); press3('ArrowRight'); return [document.activeElement === canvas(), window.failed]"), [True, 0])
        # A shed in front of the house hides it, and is the one that is touched.
        shed = "for (const pin of document.querySelectorAll('.pin')) pin.remove(); const wall = walls().find((one) => one.dataset.id === JSON.stringify(['h1', 0])).getBoundingClientRect(); return document.elementFromPoint(wall.left + wall.width / 2, wall.top + wall.height / 2).dataset.id"
        for level in ('outside', 'whole'):
            act(f"key('level-{level}').click()")
            ready('[data-key=shape-h1]')
            equal([level, act(shed)], [level, '["h1",0]'])
        # So are storeys that were added over the others, even from low.
        act("for (let i = 0; i < 3; i++) press3('ArrowUp'); $('.stage .group button:nth-child(3)').click(); const home = data(); const updatedAt = '2026-12-04T10:00:00.000Z'; for (const floor of [2, 3, 4, 5]) home.plan.levels.push({ id: floor === 5 ? 'top' : `l${floor}`, name: `N${floor}`, floor, updatedAt }); home.plan.shapes.push({ id: 't1', name: 'Combles', levelId: 'top', kind: 'room', points: [[0, 0], [6, 0], [6, 5], [0, 5]], updatedAt }); localStorage['garden-home'] = JSON.stringify(home); dispatchEvent(new StorageEvent('storage', { key: 'garden-home' }))")
        ready('[data-key=shape-t1]')
        equal(act("const { top, bottom } = canvas().getBoundingClientRect(); return walls().every((wall) => { const box = wall.getBoundingClientRect(); return box.top >= top && box.bottom <= bottom; })"), True)
        # What was drawn far away since is seen too.
        act("key('level-ground').click()")
        ready('[data-key=shape-k1]')
        act(put + "put([['f1', 'Loin', 'ground', 25, 0, 5, 5]])")
        ready('[data-key=shape-f1]')
        equal(act("const box = canvas().getBoundingClientRect(); return ['s1', 'f1'].map((id) => { const { left, right, top, bottom } = key(`shape-${id}`).getBoundingClientRect(); return left >= box.left && right <= box.right && top >= box.top && bottom <= box.bottom; })"), [True, True])
    finally:
        site.close()


def search(browser):
    """The items searched on the plan: they are alone there, in 2D and in 3D, and listed with their level."""
    site = static(ROOT / 'app')
    page, url = Page(browser), f'http://localhost:{site.port}/'
    act = lambda script: page.js(FINGERS + """
      const key = (name) => $(`[data-key=${name}]`); const pins = () => [...document.querySelectorAll('.pin')].map((pin) => pin.ariaLabel ?? pin.getAttribute('aria-label')).sort();
      const type = (text) => { const field = key('plan-search'); field.focus(); field.value = text; field.dispatchEvent(new Event('input', { bubbles: true })); return field; };
      const listed = () => [...document.querySelectorAll('.results .text')].map((one) => [...one.children].map((part) => part.textContent).join(' - ')); const counts = () => ['outside', 'ground'].map((level) => key(`level-${level}`).querySelector('.count')?.textContent ?? '');
      """ + script)  # noqa: E731
    ready = lambda what='.pin': browser.wait(f"document.querySelector('{what}')", 'the plan to be drawn')  # noqa: E731
    try:
        page.open(url)
        page.js("tab('items'); for (const name of ['Lampe', 'Lavande', 'Lit', 'Banc']) { $('#add').click(); fill('name', name); press('Enregistrer'); }")
        page.js("""const home = JSON.parse(localStorage['garden-home']); const updatedAt = '2026-12-01T10:00:00.000Z';
          home.plan = { levels: [['outside', null], ['ground', 0]].map(([id, floor]) => ({ id, name: '', floor, updatedAt })), openings: [],
            shapes: [{ id: 's1', name: 'Salon', levelId: 'ground', kind: 'room', points: [[0, 0], [40, 0], [40, 30], [0, 30]], updatedAt }] };
          const at = { Lampe: ['ground', 5, 5], Lit: ['ground', 30, 20], Lavande: ['outside', 45, 5] };
          for (const item of home.items) if (at[item.name]) { const [levelId, x, y] = at[item.name]; item.spot = { levelId, x, y }; }
          home.problems = [{ id: 'p1', areaId: 'garden', itemId: null, name: 'Fissure', notes: '', action: 'watch', priority: 'normal', since: '2026-12-01', solved: null, spot: { levelId: 'ground', x: 20, y: 10 }, createdAt: updatedAt, updatedAt }];
          localStorage['garden-home'] = JSON.stringify(home); dispatchEvent(new StorageEvent('storage', { key: 'garden-home' })); tab('plan'); document.querySelector('[data-key=level-ground]').click()""")
        ready()
        saved = page.js("return localStorage['garden-home']")
        # From afar, the items are only dots.
        equal(act("return [pins(), document.querySelectorAll('.pin.dot').length, listed(), counts()]"), [['Fissure, Problème', 'Lampe', 'Lit'], 2, [], ['', '1']])
        # Those that are found are alone, with their icon and their name. The field stays the same, for the keyboard of a phone.
        equal(act("const field = key('plan-search'); type('la'); return [field === key('plan-search'), document.activeElement === field]"), [True, True])
        ready()
        equal(act("return [pins(), document.querySelectorAll('.pin.dot').length, $('.pin .name').textContent, listed(), counts(), key('only-late')]"), [['Lampe'], 0, 'Lampe', ['Lampe - Rez-de-chaussée', 'Lavande - Extérieur'], ['1', '1'], None])
        # A result is shown on its level.
        act("press('Lavande', '.results')")
        ready('.pin.selected')
        equal(act("return [pins(), key('level-outside').ariaPressed, listed(), key('plan-search').value]"), [['Lavande'], 'true', [], 'la'])
        # The same in 3D.
        act("turn(); key('level-ground').click()")
        ready()
        equal(act("return [pins(), $('.model .pin .name').textContent]"), [['Lampe'], 'Lampe'])
        act("turn()")
        # What is not on the plan opens its page. Nothing found is told.
        act("type('banc')")
        equal(act("return listed()"), ['Banc - Pas sur le plan'])
        act("press('Banc', '.results')")
        equal(act("return $('dialog h2').textContent"), 'Banc')
        act("press('Fermer'); type('zzz')")
        equal(act("return [listed(), $('.results').textContent, pins()]"), [[], 'Aucun élément trouvé.', []])
        # The buttons over the plan are never one over the other, even with little height.
        for height in (300, 420, 667):
            act(f"document.body.style.cssText = 'min-height: 0; height: {height}px'; type('l')")
            browser.wait("Math.abs(document.body.getBoundingClientRect().height - %d) < 1 && document.querySelector('.results')" % height, 'the size to change')
            equal([height, act("const box = (node) => node.getBoundingClientRect(); const [stage, all, edit] = [box($('.stage')), box($('.stage .group')), box($('.stage .edit'))]; return [all.bottom <= edit.top, edit.bottom <= stage.bottom, all.right <= stage.right && all.left >= stage.left]")], [height, [True, True, True]])
        act("document.body.style.cssText = ''")
        # A problem that is reported where the plan is touched is seen: the search is over.
        act("type('lampe'); key('shape-s1').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); press('Signaler un problème'); fill('name', 'Tache'); press('Enregistrer')")
        ready()
        equal(act("return [key('plan-search').value, pins().includes('Tache, Problème')]"), ['', True])
        page.js(f"localStorage['garden-home'] = {json.dumps(saved)}; dispatchEvent(new StorageEvent('storage', {{ key: 'garden-home' }}))")
        # A level that was not moved by hand is seen as a whole again when there is more room.
        for view in ('.canvas:not(.model)', '.canvas.model'):
            act("document.body.style.cssText = 'min-height: 0; height: 330px'; key('level-outside').click(); key('level-ground').click(); $('.stage .group button:nth-child(3)').click()")
            browser.wait(f"document.querySelector('{view} [data-key=shape-s1]')", 'the plan to be drawn')
            small = act("return key('shape-s1').getBoundingClientRect().width")
            act("document.body.style.cssText = 'min-height: 0; height: 800px'")
            browser.wait(f"document.querySelector('[data-key=shape-s1]').getBoundingClientRect().width > {small} * 1.2", 'the plan to be larger')
            act("document.body.style.cssText = ''; turn()")
        # Looking for something else from its page brings everything back, and so does an empty search.
        act("tab('items'); press('Lit', 'main'); press('Voir sur le plan')")
        ready('.pin.selected')
        equal(act("return [pins().length, key('plan-search').value]"), [3, ''])
        act("type('lit'); type('')")
        ready()
        equal(act("return [pins().length, listed()]"), [3, []])
        equal(page.js("return localStorage['garden-home']") == saved, True)
    finally:
        site.close()


def add_here(browser):
    """An item added where the plan is touched, or one that is not on it yet, in 2D and in 3D."""
    site = static(ROOT / 'app')
    page, url = Page(browser), f'http://localhost:{site.port}/'
    act = lambda script: page.js(FINGERS + "const key = (name) => $(`[data-key=${name}]`); const item = (name) => JSON.parse(localStorage['garden-home']).items.find((one) => one.name === name); const lines = () => [...document.querySelectorAll('dialog .name')].map((n) => n.textContent); const type = (text) => { fill('name', text); $('dialog [name=name]').dispatchEvent(new Event('input', { bubbles: true })); };" + script)  # noqa: E731
    ready = lambda what: browser.wait(f"document.querySelector('{what}')", 'the plan to be drawn')  # noqa: E731
    try:
        page.open(url)
        page.js("tab('settings'); $('main [data-view=areas]').click(); press('Ajouter un domaine', 'main'); fill('name', 'Maison'); $('dialog [value=house]').checked = true; press('Enregistrer')")
        page.js("""const home = JSON.parse(localStorage['garden-home']); const updatedAt = '2026-12-01T10:00:00.000Z'; const box = (id, name, x) => ({ id, name, levelId: 'ground', kind: 'room', points: [[x, 0], [x + 5, 0], [x + 5, 5], [x, 5]], updatedAt });
          home.plan = { levels: [['outside', null], ['ground', 0]].map(([id, floor]) => ({ id, name: '', floor, updatedAt })), openings: [], shapes: [box('s1', 'Salon', 0), box('s2', 'Atelier', 5)] };
          localStorage['garden-home'] = JSON.stringify(home); dispatchEvent(new StorageEvent('storage', { key: 'garden-home' })); tab('plan'); document.querySelector('[data-key=level-ground]').click()""")
        ready('[data-key=shape-s1]')
        # Nothing else is waiting for a place: the form opens at once, and the item is there once saved, in the house.
        act("tap(middle('[data-key=shape-s1]')); press('Ajouter un élément ici'); type('Lampe'); press('Enregistrer')")
        ready('[data-hit=item]')
        equal(act("const { spot: { levelId, x, y }, areaId } = item('Lampe'); return [levelId, Math.abs(x - 2.5) < 0.1, Math.abs(y - 2.5) < 0.1, areaId !== 'garden', $('#title').textContent]"), ['ground', True, True, True, 'Plan'])
        # Even while something else is searched.
        act("key('plan-search').value = 'lampe'; key('plan-search').dispatchEvent(new Event('input', { bubbles: true })); key('shape-s1').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); press('Ajouter un élément ici'); type('Chaise'); press('Enregistrer')")
        ready('[data-hit]')
        equal(act("return [key('plan-search').value, Boolean(key(`item-${item('Chaise').id}`) ?? $('.pin.group'))]"), ['', True])
        # The name of a usual room, in a room that is not declared yet: it is this one.
        act("tap(middle('[data-key=shape-s2]')); press('Ajouter un élément ici'); type('Garage'); press('Enregistrer')")
        ready('[data-hit=item]')
        equal(act("return [item('Garage').holds, item('Garage').shapeId]"), [True, 's2'])
        # What is not on the plan yet is proposed too. In 3D, and in a room that contains items.
        act("tab('items'); $('#add').click(); type('Vélo'); press('Enregistrer'); tab('plan'); turn()")
        ready('.wall')
        act("key('shape-s2').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); press('Ajouter un élément ici')")
        equal(act("return lines()"), ['Ajouter un élément', 'Vélo'])
        act("press('Vélo')")
        ready('.wall')
        equal(act("const { spot: { levelId, x } } = item('Vélo'); return [levelId, x > 5 && x < 10, $('dialog').open]"), ['ground', True, False])
        act("key('shape-s2').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); press('Ajouter un élément ici'); type('Établi'); press('Enregistrer')")
        ready('.wall')
        equal(act("return [item('Établi').insideId === item('Garage').id, item('Établi').spot.levelId]"), [True, 'ground'])
        # A group whose items are on the plan has nothing left to place. Those that are not there yet have.
        page.js("""const home = JSON.parse(localStorage['garden-home']); const updatedAt = '2026-12-01T10:00:00.000Z'; const put = (id, name, more) => home.items.push({ id, areaId: 'garden', name, place: '', notes: '', updatedAt, ...more });
          put('g', 'Rosiers', { gathers: true }); put('r1', 'Rose rouge', { groupId: 'g', heldIn: 'garden', spot: { levelId: 'outside', x: 20, y: 20 } }); put('r2', 'Rose jaune', { groupId: 'g', heldIn: 'garden' });
          localStorage['garden-home'] = JSON.stringify(home); dispatchEvent(new StorageEvent('storage', { key: 'garden-home' }))""")
        ready('.wall')
        act("key('shape-s2').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); press('Ajouter un élément ici')")
        equal(act("return lines()"), ['Ajouter un élément', 'Rose jaune'])
        act("press('Annuler'); key('plan-search').value = 'rosiers'; key('plan-search').dispatchEvent(new Event('input', { bubbles: true }))")
        equal(act("return [...document.querySelectorAll('.results .row')].map((r) => [r.querySelector('.name').textContent, r.querySelector('small').textContent])"), [['Rose rouge', 'Extérieur'], ['Rose jaune', 'Pas sur le plan'], ['Rosiers', '1 élément sur le plan']])
        act("press('Rosiers', '.results')")
        equal(act("const text = $('dialog').textContent; press('Fermer'); key('plan-search').value = ''; key('plan-search').dispatchEvent(new Event('input', { bubbles: true })); return text.includes('Placer sur le plan')"), False)
        page.js("const home = JSON.parse(localStorage['garden-home']); home.items = home.items.filter((x) => !['g', 'r1', 'r2'].includes(x.id)); localStorage['garden-home'] = JSON.stringify(home); dispatchEvent(new StorageEvent('storage', { key: 'garden-home' }))")
        ready('.wall')
        # While the plan is changed, only the place of a new item is left to touch.
        act("turn(); press('Modifier', 'main')")
        ready('[data-key=shape-s1]')
        act("add('item'); press('Ajouter un élément'); type('Radiateur'); press('Enregistrer')")
        ready('[data-key=shape-s1]')
        equal(act("return $('.status').textContent.includes('Radiateur')"), True)
        act("const [x, y] = middle('[data-key=shape-s1]'); tap([x, y + 30])")
        equal(act("return item('Radiateur').spot.levelId"), 'ground')
        # Unless it was given a room of the plan in the form: it is there already.
        act("add('item'); press('Ajouter un élément'); type('Sauna'); fill('shapeId', 's1'); press('Enregistrer')")
        ready('[data-key=shape-s1]')
        equal(act("return [item('Sauna').shapeId, $('.status').textContent.includes('Sauna'), Boolean($('#toast')?.textContent)]"), ['s1', False, False])
        act("tool('undo').click(); tool('undo').click()")
        equal(act("return [item('Radiateur').spot ?? null, Boolean(item('Radiateur').deletedAt)]"), [None, False])
    finally:
        site.close()


def stacked_levels(browser):
    """A level drawn beside the one below: it is seen, and put over it with a button, a finger or the arrows."""
    site = static(ROOT / 'app')
    page, url = Page(browser), f'http://localhost:{site.port}/'
    act = lambda script: page.js(FINGERS + "const key = (name) => $(`[data-key=${name}]`); const data = () => JSON.parse(localStorage['garden-home']); const at = () => { const { plan, items } = data(); return [...plan.shapes.find((one) => one.id === 'u1').points[0], plan.openings[0].x, items[0].spot.x]; };" + script)  # noqa: E731
    ready = lambda what: browser.wait(f"document.querySelector('{what}')", 'the plan to be drawn')  # noqa: E731
    try:
        page.open(url)
        page.js("tab('items'); $('#add').click(); fill('name', 'Lampe'); press('Enregistrer')")
        page.js("""const home = JSON.parse(localStorage['garden-home']); const updatedAt = '2026-12-01T10:00:00.000Z'; const box = (id, name, levelId, x, y) => ({ id, name, levelId, kind: 'room', points: [[x, y], [x + 6, y], [x + 6, y + 5], [x, y + 5]], updatedAt });
          home.plan = { levels: [['outside', null], ['ground', 0], ['up', 1]].map(([id, floor]) => ({ id, name: id === 'up' ? 'Étage' : '', floor, updatedAt })), shapes: [box('s1', 'Salon', 'ground', 0, 0), box('u1', 'Bureau', 'up', 9, 2)],
            openings: [{ id: 'w1', levelId: 'up', kind: 'window', x: 12, y: 2, angle: 0, width: 1.4, updatedAt }] };
          home.items[0].spot = { levelId: 'up', x: 10, y: 4 }; localStorage['garden-home'] = JSON.stringify(home); dispatchEvent(new StorageEvent('storage', { key: 'garden-home' })); tab('plan'); document.querySelector('[data-key=level-up]').click()""")
        ready('[data-key=shape-u1]')
        equal(act("return $('.beside')"), None)
        act("press('Modifier', 'main')")
        ready('.beside')
        # The button puts it over the ground floor, with its window and its item. Undone and done again.
        act("key('levels').click(); press('Aligner ce niveau sur « Rez-de-chaussée »')")
        ready('[data-key=lay-fit]')
        inside = "const box = canvas().getBoundingClientRect(); return [...document.querySelectorAll('.beside, [data-key=shape-u1]')].every((node) => { const { left, right, top, bottom } = node.getBoundingClientRect(); return left >= box.left && right <= box.right && top >= box.top && bottom <= box.bottom; })"
        equal(act(inside), True)
        act("press('Superposer', 'main')")
        equal(act("return at()"), [0, 0, 3, 1])
        act("tool('undo').click()")
        equal(act("return at()"), [9, 2, 12, 10])
        act("tool('redo').click()")
        ready('[data-key=shape-u1]')
        # With a finger, from anywhere, it stops when it is in line. A tap does nothing.
        act("const meter = key('shape-u1').getBoundingClientRect().width / 6; const [x, y] = middle('[data-key=shape-u1]'); drag([x, y], [x + 3 * meter, y + 2 * meter]); tap([x, y])")
        ready('[data-key=shape-u1]')
        moved = act("return at()")
        equal([moved[0] > 2.5, round(moved[2] - moved[0], 6), round(moved[3] - moved[0], 6), page.js("return $('dialog').open")], [True, 3, 1, False])
        act("const meters = at()[0], down = data().plan.shapes.find((one) => one.id === 'u1').points[0][1]; const meter = key('shape-u1').getBoundingClientRect().width / 6; const [x, y] = middle('[data-key=shape-u1]'); drag([x, y], [x - meters * meter + 4, y - down * meter + 4])")
        equal(act("return at()"), [0, 0, 3, 1])
        act("canvas().focus(); canvas().dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))")
        equal(act("return at()"), [0.1, 0, 3.1, 1.1])
        act("tool('undo').click()")
        # Turned by a quarter: the window is on the right.
        act("press('Tourner', 'main')")
        equal(act("const { x, angle } = data().plan.openings[0]; return [x, angle]"), [5.5, 90])
        act("tool('undo').click(); press('Terminer', 'main')")
        ready('[data-key=tool-select]')
        equal(act("return at()"), [0, 0, 3, 1])
        # Not while a picture is put in its place: the two would be moved at once.
        page.js("const c = document.createElement('canvas'); c.width = c.height = 40; c.toBlob((blob) => { const data = new DataTransfer(); data.items.add(new File([blob], 'photo.png')); const input = $('main input[accept]'); input.files = data.files; input.dispatchEvent(new Event('change')); })")
        browser.wait("document.querySelector('.picture')", 'the picture to be shown')
        act("key('levels').click()")
        equal(act("return $('dialog').textContent.includes('Aligner')"), False)
        act("press('Fermer')")
        # The ground floor and the outside have nothing below to be put over, and the outline is only for drawing.
        act("key('level-outside').click(); key('levels').click()")
        equal(act("return $('dialog').textContent.includes('Aligner')"), False)
        act("press('Fermer'); $('#back').click()")
        ready('[data-key=level-up]')
        act("key('level-up').click()")
        equal(act("return $('.beside')"), None)
    finally:
        site.close()


def parts(browser):
    """A wall, a door and a window of the plan: touched to note a problem or a task, with its trade."""
    site = static(ROOT / 'app')
    page, url = Page(browser), f'http://localhost:{site.port}/'
    tools = FINGERS + "const data = () => JSON.parse(localStorage['garden-home']); const kinds = () => [...$('dialog [name=kind]').options].map((o) => o.textContent); const enter = (selector) => { $(selector).focus(); $(selector).dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); }; const pins = () => [...document.querySelectorAll('[data-hit=part]')].map((x) => x.getAttribute('aria-label')); "
    act = lambda script: page.js(tools + script)  # noqa: E731
    ready = lambda: browser.wait("document.querySelector('[data-key=shape-s1]')", 'the plan to be drawn')  # noqa: E731
    try:
        page.open(url)
        page.js("tab('settings'); $('main [data-view=areas]').click(); press('Ajouter un domaine', 'main'); fill('name', 'Maison'); press('Enregistrer'); const home = JSON.parse(localStorage['garden-home']); const updatedAt = '2026-12-01T10:00:00.000Z'; home.plan = { levels: [{ id: 'ground', name: '', floor: 0, updatedAt }], shapes: [{ id: 's1', name: 'Salon', levelId: 'ground', kind: 'room', points: [[0, 0], [6, 0], [6, 5], [0, 5]], updatedAt }], openings: [{ id: 'w1', levelId: 'ground', kind: 'window', x: 3, y: 0, angle: 0, width: 1.4, updatedAt }, { id: 'd1', levelId: 'ground', kind: 'door', x: 6, y: 2.5, angle: 90, width: 0.9, updatedAt }] }; localStorage['garden-home'] = JSON.stringify(home); dispatchEvent(new StorageEvent('storage', { key: 'garden-home' })); tab('plan')")
        ready()
        # A window: a shutter that is stuck. It is about the house, without any item.
        act("tap(middle('[data-key=opening-w1] .touch'))")
        equal(act("return [$('dialog h2').textContent, $('dialog hgroup p').textContent.replace('\u00a0', ' ')]"), ['Fenêtre (Salon)', '1,4 m'])
        act("press('Signaler un problème')")
        equal(act("return [kinds(), $('dialog [name=kind]').value, $('dialog [name=subject]').selectedOptions[0].textContent, $('dialog [name=part]').selectedOptions[0].textContent]"), [['Non précisé', 'Fenêtre', 'Volet ou portail', 'Serrure'], 'window', 'Maison', 'Fenêtre (Salon)'])
        act("fill('name', 'Volet coincé'); fill('kind', 'shutter'); press('Enregistrer')")
        ready()
        equal(act("return [data().problems[0].kind, data().problems[0].part, pins()]"), ['shutter', {'id': 'w1'}, ['Volet coincé, Problème']])
        # A wall: a task about the plumbing. The middle of the room still opens the room.
        act("const [x, y] = middle('[data-key=shape-s1]'); const { height } = $('[data-key=shape-s1]').getBoundingClientRect(); tap([x, y + height / 2 - 6])")
        equal(act("return $('dialog h2').textContent"), 'Mur 3 (Salon)')
        act("press('Ajouter une tâche')")
        equal(act("return [kinds(), $('dialog [name=kind]').value]"), [['Non précisé', 'Mur, sol ou plafond', 'Plomberie', 'Électricité', 'Chauffage'], 'wall'])
        act("fill('name', 'Purger le tuyau'); fill('kind', 'plumbing'); press('Enregistrer')")
        ready()
        equal(act("const [{ kind, part }] = data().tasks; return [kind, part.id, part.side, Math.abs(part.at - 0.5) < 0.05, pins().length]"), ['plumbing', 's1', 2, True, 2])
        act("enter('[data-key=shape-s1]')")
        equal(act("return [...document.querySelectorAll('dialog .name')].map((n) => n.textContent)"), ['Volet coincé', 'Purger le tuyau', 'Ajouter un élément ici', 'Choisir un mur', 'En faire un local', 'Signaler un problème'])
        # Without touching the walls, from the list.
        act("press('Choisir un mur'); press('Mur 3')")
        equal(act("return document.querySelectorAll('dialog .task').length"), 1)
        # It is told in the lists, and found again on the plan.
        act("press('Fermer'); tab('tasks')")
        equal(act("return [...document.querySelectorAll('main .task small')].map((n) => n.textContent)"), ["Volet ou portail · Fenêtre (Salon) · À réparer · aujourd'hui", 'Plomberie · Mur 3 (Salon)'])
        act("press('Volet coincé', 'main'); press('Voir sur le plan')")
        ready()
        equal(act("return $('.pin.selected').getAttribute('aria-label')"), 'Volet coincé, Problème')
        # Done: it is in the history of the wall, and no longer on the plan.
        act("tab('tasks'); press('Purger le tuyau', 'main'); press(\"C'est fait\"); press(\"C'est fait\"); tab('plan')")
        ready()
        act("enter('[data-key=shape-s1]'); press('Choisir un mur'); press('Mur 3')")
        equal(act("return [document.querySelectorAll('dialog .task').length, [...document.querySelectorAll('dialog .name')].map((n) => n.textContent)]"), [0, ['Ajouter un élément ici', 'Ajouter une tâche', 'Signaler un problème', 'Purger le tuyau']])
        # Trying a corner on the next one, then coming back, changes nothing: neither the walls nor what is about them.
        act("press('Fermer'); $('[data-key=shape-s1]').focus(); press('Modifier', 'main')")
        browser.wait("document.querySelector('[data-key=tool-select]')", 'the plan to be changed')
        ready()
        act("window.before = JSON.stringify(data().entries.map((x) => x.part)); $('#toast')?.remove(); enter('[data-key=shape-s1]')")
        browser.wait("document.querySelector('[data-key=corner-0]')", 'the corners')
        act("const [from, to] = [middle('[data-key=corner-0]'), middle('[data-key=corner-1]')]; finger('pointerdown', from); finger('pointermove', [(from[0] + to[0]) / 2, from[1]]); finger('pointermove', to); finger('pointermove', [from[0] + 40, from[1]]); finger('pointerup', [from[0] + 40, from[1]])")
        equal(act("return [shapes()[0].points.length, JSON.stringify(data().entries.map((x) => x.part)) === window.before]"), [4, True])
        # Without a corner, it goes to another wall. Undoing brings it back where it was.
        act("enter('[data-key=corner-2]'); press('Retirer ce coin', 'main')")
        equal(act("return [shapes()[0].points.length, JSON.stringify(data().entries.map((x) => x.part)) === window.before]"), [3, False])
        act("document.querySelector('[data-key=tool-undo]').click()")
        equal(act("return [shapes()[0].points.length, JSON.stringify(data().entries.map((x) => x.part)) === window.before]"), [4, True])
        act("$('#back').click()")
        ready()
        # A door that is also about the item of its room is a single problem on the plan. In a small room, the middle is still the room.
        page.js("const home = JSON.parse(localStorage['garden-home']); const updatedAt = '2026-12-02T10:00:00.000Z'; home.plan.shapes.push({ id: 's2', name: '', levelId: 'ground', kind: 'room', points: [[7, 0], [7.8, 0], [7.8, 1.2], [7, 1.2]], updatedAt }); home.plan.openings.push({ id: 'd2', levelId: 'ground', kind: 'door', x: 7, y: 0.6, angle: 90, width: 0.8, updatedAt }); localStorage['garden-home'] = JSON.stringify(home); dispatchEvent(new StorageEvent('storage', { key: 'garden-home' })); $('#toast')?.remove()")
        ready()
        act("tap(middle('[data-key=shape-s2]'))")
        equal(act("return $('dialog h2').textContent"), 'Pièce')
        act("press('En faire un local'); fill('name', 'Garage'); press('Enregistrer')")
        ready()
        act("enter('[data-key=opening-d2]'); press('Signaler un problème')")
        equal(act("return $('dialog [name=subject]').selectedOptions[0].textContent.endsWith('Garage')"), True)
        act("fill('name', 'Serrure bloquée'); fill('kind', 'lock'); press('Enregistrer')")
        ready()
        equal(act("return [$('[data-key=only-problem]').textContent, $('[data-key=level-ground] .count').textContent]"), ['Problèmes (2)', '2'])
        act("tab('tasks'); press('Serrure bloquée', 'main'); press('Supprimer'); press('Supprimer')")
        # Anywhere else, the trade is chosen without any plan, and the window can be deleted: the problem stays.
        act("tab('tasks'); press('Signaler un problème', 'main'); fill('name', 'Tuile cassée')")
        equal(act("return [kinds().length, $('dialog [name=part]')]"), [10, None])
        act("fill('kind', 'roof'); press('Enregistrer'); const home = data(); home.plan.openings[0].deletedAt = home.plan.openings[0].updatedAt = '2099-01-01T00:00:00.000Z'; localStorage['garden-home'] = JSON.stringify(home); dispatchEvent(new StorageEvent('storage', { key: 'garden-home' }))")
        equal(act("return [...document.querySelectorAll('main .task small')].map((n) => n.textContent)"), ["Volet ou portail · À réparer · aujourd'hui", "Toiture · À réparer · aujourd'hui"])
    finally:
        site.close()


def fittings(browser):
    """What is on a wall or a window: a socket, a radiator, a shutter. They are items, that follow the plan."""
    site = static(ROOT / 'app')
    page, url = Page(browser), f'http://localhost:{site.port}/'
    tools = FINGERS + "const data = () => JSON.parse(localStorage['garden-home']); const enter = (selector) => { $(selector).focus(); $(selector).dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); }; const lines = (at = 'dialog') => [...document.querySelectorAll(`${at} .name`)].map((n) => n.textContent); const usual = () => [...document.querySelectorAll('dialog .usual button')].map((b) => b.textContent); const one = (name) => data().items.find((x) => x.name === name); "
    act = lambda script: page.js(tools + script)  # noqa: E731
    ready = lambda: browser.wait("document.querySelector('[data-key=shape-s1]')", 'the plan to be drawn')  # noqa: E731
    try:
        page.open(url)
        page.js("tab('items'); press('Ajouter un local', 'main'); fill('name', 'Salon'); press('Enregistrer'); const home = JSON.parse(localStorage['garden-home']); const updatedAt = '2026-12-01T10:00:00.000Z'; home.items[0].shapeId = 's1'; home.plan = { levels: [{ id: 'ground', name: '', floor: 0, updatedAt }], shapes: [{ id: 's1', name: 'Salon', levelId: 'ground', kind: 'room', points: [[0, 0], [6, 0], [6, 5], [0, 5]], updatedAt }], openings: [{ id: 'w1', levelId: 'ground', kind: 'window', x: 3, y: 0, angle: 0, width: 1.4, updatedAt }] }; localStorage['garden-home'] = JSON.stringify(home); dispatchEvent(new StorageEvent('storage', { key: 'garden-home' })); tab('plan')")
        ready()
        # A window: what it usually has is proposed.
        act("enter('[data-key=opening-w1]'); press('Ajouter un élément ici')")
        equal(act("return [usual(), $('dialog [name=insideId]').selectedOptions[0].textContent, $('dialog [name=part]').selectedOptions[0].textContent]"), [['Volet', 'Store', 'Moustiquaire'], 'Salon', 'Fenêtre (Salon)'])
        act("press('Volet'); press('Enregistrer')")
        ready()
        equal(act("const { part, icon, insideId, spot } = one('Volet'); return [part, icon, insideId === one('Salon').id, spot ?? null]"), [{'id': 'w1'}, 'shutter', True, None])
        # The window can still be opened, and the item leads to it.
        act("enter('[data-key=opening-w1]')")
        equal(act("return lines()"), ['Volet', 'Ajouter un élément ici', 'Ajouter une tâche', 'Signaler un problème'])
        act("press('Volet'); press('Signaler un problème'); fill('name', 'Lame cassée'); press('Enregistrer'); enter('[data-key=opening-w1]')")
        equal(act("return [lines().slice(0, 3), $('dialog .problem small').textContent.includes('Volet')]"), [['Volet', 'Ajouter un élément ici', 'Lame cassée'], True])
        act("press('Volet'); press('Fenêtre (Salon)')")
        equal(act("return $('dialog h2').textContent"), 'Fenêtre (Salon)')

        # A wall, where it was touched.
        act("press('Fermer'); const [x, y] = middle('[data-key=shape-s1]'); const { width, height } = $('[data-key=shape-s1]').getBoundingClientRect(); tap([x - width / 4, y + height / 2 - 6])")
        act("press('Ajouter un élément ici')")
        equal(act("const all = usual(); press('Radiateur'); press('Enregistrer'); return all"), ['Prise', 'Interrupteur', 'Radiateur', 'Cadre'])
        ready()
        equal(act("const { part } = one('Radiateur'); return [part.id, part.side, Math.abs(part.at - 0.75) < 0.05]"), ['s1', 2, True])
        # Opened from its room, it still leads to its window.
        act("enter('[data-key=shape-s1]'); press('Volet')")
        equal(act("const inside = lines().includes('Fenêtre (Salon)'); press('Modifier'); const { value } = $('dialog [name=part]'); press('Annuler'); return [inside, value]"), [True, 'kept'])
        # In the list, it is in its room and tells its wall.
        act("tab('items')")
        equal(act("return [...document.querySelectorAll('main .row')].map((r) => [r.querySelector('.name').textContent, r.querySelector('small')?.textContent ?? ''])"), [['Salon', ''], ['Radiateur', 'Mur 3 (Salon)'], ['Volet', 'Fenêtre (Salon)']])
        # One that exists can be put there.
        act("press('Ajouter un local', 'main'); fill('name', 'Garage'); press('Enregistrer'); $('#add').click(); fill('name', 'Tableau'); press('Enregistrer'); tab('plan')")
        ready()
        act("enter('[data-key=shape-s1]'); press('Choisir un mur'); press('Mur 1'); press('Ajouter un élément ici'); window.offered = lines(); press('Tableau')")
        equal(act("return window.offered"), ['Ajouter un élément', 'Tableau'])  # and not the garage
        equal(act("return [one('Tableau').part, one('Tableau').insideId === one('Salon').id]"), [{'id': 's1', 'side': 0, 'at': 0.5}, True])

        # On the plan, it goes along the walls, then leaves them. Undoing puts it back.
        act("$('#toast')?.remove(); $('.edit').click()")
        browser.wait("document.querySelector('[data-key=tool-select]')", 'the plan to be changed')
        ready()
        act("window.before = JSON.stringify(one('Radiateur').part); window.item = `[data-id=\"${one('Radiateur').id}\"]`; const [from, room] = [middle(window.item), middle('[data-key=shape-s1]')]; finger('pointerdown', from); finger('pointermove', [room[0], from[1]]); finger('pointerup', [room[0], from[1]])")
        equal(act("const { part, spot } = one('Radiateur'); return [part.side, Math.abs(part.at - 0.5) < 0.06, spot ?? null]"), [2, True, None])
        act("const [from, room] = [middle(window.item), middle('[data-key=shape-s1]')]; finger('pointerdown', from); finger('pointermove', room); finger('pointerup', room)")
        equal(act("const { part, spot } = one('Radiateur'); return [part ?? null, spot.levelId]"), [None, 'ground'])
        act("$('[data-key=tool-undo]').click(); $('[data-key=tool-undo]').click()")
        equal(act("return JSON.stringify(one('Radiateur').part) === window.before"), True)
        act("$('#back').click()")
        ready()
        # Taken off in its form, or once the window is deleted: the item stays.
        act("tab('items'); press('Radiateur', 'main'); press('Modifier'); fill('part', ''); press('Enregistrer'); const home = data(); home.plan.openings[0].deletedAt = home.plan.openings[0].updatedAt = '2099-01-01T00:00:00.000Z'; localStorage['garden-home'] = JSON.stringify(home); dispatchEvent(new StorageEvent('storage', { key: 'garden-home' }))")
        equal(act("return [one('Radiateur').part ?? null, [...document.querySelectorAll('main .row small')].map((n) => n.textContent)]"), [None, ['Mur 1 (Salon)']])
        # No room was wanted. What is to do for its group is told by the wall too.
        act("tab('plan')")
        ready()
        act("enter('[data-key=shape-s1]'); press('Choisir un mur'); press('Mur 2'); press('Ajouter un élément ici'); press('Ajouter un élément'); fill('name', 'Prise'); fill('insideId', ''); press('Enregistrer')")
        equal(act("const { part, insideId } = one('Prise'); return [part.side, insideId ?? null]"), [1, None])
        page.js("const home = JSON.parse(localStorage['garden-home']); const updatedAt = '2099-01-01T00:00:00.000Z'; home.items.push({ id: 'g', areaId: 'garden', name: 'Prises', place: '', notes: '', gathers: true, updatedAt }); Object.assign(home.items.find((x) => x.name === 'Prise'), { groupId: 'g', heldIn: 'garden', updatedAt }); home.tasks.push({ id: 't', areaId: 'garden', itemId: 'g', name: 'Tester', notes: '', repeat: null, season: null, due: null, dueFrom: null, createdAt: updatedAt, updatedAt }); localStorage['garden-home'] = JSON.stringify(home); dispatchEvent(new StorageEvent('storage', { key: 'garden-home' }))")
        ready()
        act("enter('[data-key=shape-s1]'); press('Choisir un mur'); press('Mur 2')")
        equal(act("return [...document.querySelectorAll('dialog .task')].map((x) => [x.querySelector('.name').textContent, x.querySelector('small').textContent.startsWith('Prise')])"), [['Tester', True]])
        # What is late comes first, then what is to do now, the one of the group included: on the page of the wall, and on the one of the item.
        sections = "const sections = () => [...document.querySelectorAll('dialog .task')].map((x) => [x.closest('.group').previousElementSibling.textContent, x.querySelector('.name').textContent]); "
        first = [['En retard', 'Resserrer'], ['À faire maintenant', 'Tester'], ['À venir', 'Dépoussiérer']]
        page.js("const home = JSON.parse(localStorage['garden-home']); const { id: itemId, areaId } = home.items.find((x) => x.name === 'Prise'); const updatedAt = '2099-01-01T00:00:00.000Z'; home.tasks.push(...[['Dépoussiérer', '2098-01-01'], ['Resserrer', '2020-01-01']].map(([name, due]) => ({ id: name, areaId, itemId, name, notes: '', due, dueFrom: null, repeat: null, season: null, createdAt: updatedAt, updatedAt }))); localStorage['garden-home'] = JSON.stringify(home); dispatchEvent(new StorageEvent('storage', { key: 'garden-home' }))")
        ready()
        act("enter('[data-key=shape-s1]'); press('Choisir un mur'); press('Mur 2')")
        equal(act(sections + "return sections()"), first)
        act("press('Prise')")
        equal(act(sections + "return [$('dialog h2').textContent, sections()]"), ['Prise', first])
        # Without any plan any more, the drawing gives way to the list.
        act("press('Fermer'); $('.edit').click()")
        browser.wait("document.body.dataset.view === 'draw'", 'the drawing to be shown')
        page.js("const home = JSON.parse(localStorage['garden-home']); delete home.plan; localStorage['garden-home'] = JSON.stringify(home); dispatchEvent(new StorageEvent('storage', { key: 'garden-home' }))")
        equal(act("return [document.body.dataset.view, lines('main').length > 0]"), ['items', True])
    finally:
        site.close()


def redirected_app(hub):
    """A copy of the app that talks to the fake GitHub."""
    folder = Path(tempfile.mkdtemp(prefix='garden-home-e2e-sync-'))
    shutil.copytree(ROOT / 'app', folder / 'app')
    for name in ('index.html', 'js/sync.js'):
        path = folder / 'app' / name
        source = path.read_text()
        redirected = source.replace('https://api.github.com', f'http://127.0.0.1:{hub.port}')
        assert redirected != source
        path.write_text(redirected)
    return folder


def photos(browser):
    """Photos of an item: added, kept without what the camera wrote, shared, received when opened, then deleted everywhere."""
    hub, page = FakeGitHub(), Page(browser)
    folder = redirected_app(hub)
    site = static(folder / 'app')
    first, second = (f'http://{host}:{site.port}/' for host in ('localhost', '127.0.0.1'))
    set_up = "tab('settings'); press('Synchronisation', 'main'); fill('repo', 'example/home-data'); fill('token', 'fake-token'); press('Enregistrer');"
    status = lambda text, what: browser.wait(f"document.querySelector('#sync').textContent.includes({json.dumps(text)})", what)  # noqa: E731
    helpers = """
      const data = () => JSON.parse(localStorage['garden-home']);
      const give = (...files) => { const input = $('dialog input[type=file]'); const all = new DataTransfer(); files.forEach((file) => all.items.add(file)); input.files = all.files; input.dispatchEvent(new Event('change')); };
      const color = (canvas) => [...canvas.getContext('2d').getImageData(canvas.width / 2, canvas.height / 2, 1, 1).data].map((v) => (v > 128 ? 1 : 0)).slice(0, 3).join('');
      const page = (name) => { tab('items'); press(name, 'main'); };
    """
    act = lambda script: page.js(helpers + script)  # noqa: E731
    try:
        page.open(first)
        act("tab('items'); $('#add').click(); fill('name', 'Haie'); press('Enregistrer'); page('Haie')")
        equal(act("return [$('.photos'), $('dialog').textContent.includes('Ajouter une photo')]"), [None, True])
        # Noise, much heavier than what is shared, with a red middle. A note is written in the file, like the place where a photo is taken.
        act("""const c = document.createElement('canvas'); c.width = 2400; c.height = 1800; const g = c.getContext('2d'); const all = g.createImageData(2400, 1800);
          for (let i = 0; i < all.data.length; i++) all.data[i] = i % 4 === 3 ? 255 : Math.random() * 255; g.putImageData(all, 0, 0); g.fillStyle = '#f00'; g.fillRect(900, 600, 600, 600);
          c.toBlob((blob) => { window.photo = new File([blob, 'SECRET-PLACE'], 'a.jpg', { type: 'image/jpeg' }); }, 'image/jpeg', 0.95);""")
        browser.wait('window.photo', 'the photo to be made')
        act("give(window.photo)")
        browser.wait("document.querySelector('.photo.shown')", 'the photo to be shown')
        [kept] = act("return data().photos")
        equal([max(kept['width'], kept['height']) <= 1600, act("return color($('.photo canvas'))"), act("return $('dialog .help').textContent.startsWith('Seulement sur cet appareil')")], [True, '100', True])
        size, clean = page.browser.js_async("""const done = arguments[0]; const open = indexedDB.open('garden-home-photos', 1);
          open.onsuccess = () => { const all = open.result.transaction('pictures').objectStore('pictures').getAll(); all.onsuccess = async () => { open.result.close(); done([all.result[0].blob.size, !(await all.result[0].blob.text()).includes('SECRET')]); }; };""")
        equal([size <= 300_000, clean], [True, True])
        # What is not a picture is refused, and the page stays.
        act("give(new File(['hello'], 'x.jpg'))")
        browser.wait("document.querySelector('#toast')", 'the reason')
        equal(act("return [$('#toast').textContent.startsWith('Cette image ne peut pas'), document.querySelectorAll('.photo').length]"), [True, 1])
        act("$('.photo').click()")
        browser.wait("document.querySelector('canvas.large')?.hidden === false", 'the large photo')
        equal(act("return [color($('canvas.large')), $('canvas.large').width]"), ['100', kept['width']])

        # Shared once synchronization is on, each in a file of its own.
        act("press('Fermer'); $('dialog').close(); " + set_up)
        status('Synchronisé', 'the first upload')
        equal([list(hub.photos), len(hub.photos[f"{kept['id']}.jpg"]) < 410_000, 'photos' in hub.data], [[f"{kept['id']}.jpg"], True, True])

        # The other phone only receives it when it is opened, then keeps it.
        page.open(second)
        act(set_up)
        status('Synchronisé', 'the data to arrive')
        act("page('Haie')")
        equal(act("return [document.querySelectorAll('.photo').length, $('.photo.shown'), $('dialog .help').textContent.startsWith('Partagées')]"), [1, None, True])
        hub.stop()
        act("$('.photo').click()")
        browser.wait("document.querySelector('dialog [role=status]')?.textContent.startsWith('GitHub est injoignable') || document.querySelector('dialog [role=status]')?.textContent.includes('connexion')", 'the lack of connection to be told')
        hub.start()
        act("press('Fermer'); $('.photo').click()")
        browser.wait("document.querySelector('canvas.large')?.hidden === false", 'the photo to be received')
        equal(act("return color($('canvas.large'))"), '100')
        act("press('Fermer')")
        browser.wait("document.querySelector('.photo.shown')", 'the photo to be kept')

        # Deleted there, it leaves the repository, then the first phone.
        act("$('.photo').click(); press('Supprimer')")
        equal(act("return $('dialog .message').textContent.includes('historique')"), True)
        act("press('Supprimer')")
        equal(act("return [$('dialog h2').textContent, $('.photos')]"), ['Haie', None])
        deadline = time.time() + 12
        while hub.photos:
            assert time.time() < deadline, 'the photo stayed in the repository'
            time.sleep(.1)
        page.open(first)
        browser.wait("JSON.parse(localStorage['garden-home']).photos[0].deletedAt", 'the deletion to arrive')
        page.open(first)
        left = """window.left = -1; const open = indexedDB.open('garden-home-photos', 1); open.onsuccess = () => { const all = open.result.transaction('pictures').objectStore('pictures').count(); all.onsuccess = () => { open.result.close(); window.left = all.result; }; };"""
        page.js(f"setInterval(() => {{ {left} }}, 200)")
        browser.wait('window.left === 0', 'the photo to be erased from the first phone')
    finally:
        hub.stop()
        site.close()
        shutil.rmtree(folder, ignore_errors=True)


def two_phones(browser):
    """The app talking to a fake GitHub, at two addresses. Two origins have separate storage, like two phones."""
    hub, page = FakeGitHub(), Page(browser)
    folder = redirected_app(hub)
    site = static(folder / 'app')
    first, second = (f'http://{host}:{site.port}/' for host in ('localhost', '127.0.0.1'))
    set_up = "tab('settings'); press('Synchronisation', 'main'); fill('repo', 'example/home-data'); fill('token', 'fake-token'); press('Enregistrer');"
    add = lambda name: page.js(f"tab('tasks'); $('#add').click(); fill('name', {json.dumps(name)}); press('Enregistrer')")  # noqa: E731
    status = lambda text, what: browser.wait(f"document.querySelector('#sync').textContent.includes({json.dumps(text)})", what)  # noqa: E731
    shown = lambda name, what: browser.wait(f"[...document.querySelectorAll('main .name')].some((n) => n.textContent === {json.dumps(name)})", what)  # noqa: E731

    def uploaded(before):
        deadline = time.time() + 12
        while hub.uploads == before:
            if time.time() > deadline:
                raise AssertionError('nothing was uploaded')
            time.sleep(.1)

    try:
        page.open(first)
        equal(page.js("return [$('#sync').hidden, tab('settings'), $('main').textContent.includes('Désactivée')]"), [True, None, True])
        add('Tondre')
        page.js("tab('settings'); press('Synchronisation', 'main'); fill('repo', 'x'); fill('token', 'fake-token'); press('Enregistrer')")
        equal(page.js("return [$('dialog').open, $('#toast').textContent]"), [True, 'Indiquez le dépôt sous la forme propriétaire/nom.'])
        page.js("press('Annuler')")
        page.js(set_up)
        status('Synchronisé', 'the first upload')

        # The other phone already has something of its own: both are kept.
        page.open(second)
        add('Semer')
        page.js(set_up + "tab('tasks')")
        shown('Tondre', 'the task of the first phone')
        status('Synchronisé', 'the end of the synchronization')
        equal(sorted(task['name'] for task in hub.data['tasks']), ['Semer', 'Tondre'])
        page.open(first)
        shown('Semer', 'the task of the second phone')

        # Without a connection, then with it again.
        status('Synchronisé', 'an idle state')
        hub.stop()
        page.js("$('#sync').click()")
        status('Hors ligne', 'the offline status')
        add('Arroser')
        hub.start()
        page.open(first)
        status('Synchronisé', 'the recovery')
        equal(len(hub.data['tasks']), 3)

        # What arrives while a finger is on the screen is shown once it is lifted, and what is being typed stays.
        other = hub.data
        other['tasks'].append({**other['tasks'][0], 'id': 'far', 'name': 'Tailler'})
        hub.data = other
        page.js("$('main').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 7 })); window.old = $('main').firstChild; $('#sync').click()")
        browser.wait("localStorage.getItem('garden-home').includes('Tailler')", 'the new task to be saved')
        equal(page.js("return [window.old.isConnected, names().includes('Tailler')]"), [True, False])
        page.js("$('main').dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 7 }))")
        shown('Tailler', 'the new task')

        # A backup is added to what is shared, instead of replacing it.
        status('Synchronisé', 'an idle state')
        backup = {**hub.data, 'tasks': [{**hub.data['tasks'][0], 'id': 'old', 'name': 'Ancienne'}]}
        page.js(f"tab('settings'); const input = $('input[type=file]'), d = new DataTransfer(); d.items.add(new File([{json.dumps(json.dumps(backup))}], 'x.json')); input.files = d.files; input.dispatchEvent(new Event('change'))")
        browser.wait("document.querySelector('dialog').open", 'the question')
        before = hub.uploads
        page.js("press('Fusionner')")
        uploaded(before)
        equal(sorted(task['name'] for task in hub.data['tasks']), ['Ancienne', 'Arroser', 'Semer', 'Tailler', 'Tondre'])

        # A newer format is left alone, and changes wait.
        status('Synchronisé', 'an idle state')
        good = hub.data
        hub.data = {**good, 'version': good['version'] + 1}
        frozen = hub.content
        add('En attente')
        status('Mettre à jour', 'the request to update')
        equal([hub.content == frozen, page.js("$('#sync').click(); return $('dialog .message').textContent.endsWith(\"Recharger l'application maintenant ?\")")], [True, True])
        hub.data = good
        page.open(first)
        status('Synchronisé', 'the pending change')
        equal(len(hub.data['tasks']), 6)

        # A repository that becomes public receives nothing.
        hub.private, before = False, hub.uploads
        add('Privée')
        status('échec', 'the refusal')
        equal(page.js("$('#sync').click(); return $('dialog .message').textContent"), 'Synchronisation refusée : ce dépôt est public. Utilisez un dépôt privé.')
        equal([hub.uploads, hub.tokens, 'fake-token' in json.dumps(hub.data)], [before, {'Bearer fake-token'}, False])

        # Stopping erases the token, and keeps the data.
        page.js("$('dialog').close(); tab('settings'); press('Arrêter la synchronisation', 'main'); press('Arrêter la synchronisation')")
        equal(page.js("return [$('#sync').hidden, JSON.stringify(localStorage).includes('fake-token'), JSON.parse(localStorage['garden-home']).tasks.length]"), [True, False, 7])

        # The published app may not contact any other server.
        real = static(ROOT / 'app')
        try:
            page.open(f'http://localhost:{real.port}/')
            page.js(f"document.addEventListener('securitypolicyviolation', (e) => {{ window.refused = e.effectiveDirective; }}); fetch('http://127.0.0.1:{hub.port}/repos/x').catch(() => {{}})")
            browser.wait("window.refused === 'connect-src'", 'the request to be refused')
        finally:
            real.close()
    finally:
        hub.stop()
        site.close()
        shutil.rmtree(folder, ignore_errors=True)


def updates(browser):
    """The app is given as a whole version, whatever happens to the connection while a new one arrives."""
    folder = Path(tempfile.mkdtemp(prefix='garden-home-e2e-updates-'))
    shutil.copytree(ROOT / 'app', folder / 'app')
    lost, held, released = set(), set(), threading.Event()
    late, given_up = set(), threading.Event()

    def before(path):
        if path in late:
            given_up.wait(30)
            raise ConnectionError
        if path in lost:
            raise ConnectionError
        if path in held:
            released.wait(30)

    def publish(n):
        # The first file and the last one of a page: both have to be of the same version.
        for name, old, new in (('index.html', '<html ', f'<html data-n="{n}" '), ('js/version.js', f"'{VERSION}'", f"'{VERSION}+{n}'")):
            path = folder / 'app' / name
            path.write_text((ROOT / 'app' / name).read_text().replace(old, new))
            os.utime(path, (time.time() + 60 * n,) * 2)  # the server compares dates to the second

    page, site = Page(browser), static(folder / 'app', before)
    url = f'http://localhost:{site.port}/'
    shown = "return [document.documentElement.dataset.n ?? null, document.querySelector('#version').textContent]"

    try:
        page.open(url)
        browser.wait('navigator.serviceWorker.controller', 'the service worker')
        old = [None, f'Version {VERSION}']
        equal(page.js(shown), old)

        # One file is lost: the kept version is given, not a mix.
        publish(1)
        lost.add('/js/version.js')
        page.open(url)
        equal(page.js(shown), old)

        # The loss is only noticed after a while, once the app was opened again: that opening must not count on the same download.
        lost.clear()
        late.add('/js/version.js')
        page.open(url)
        equal(page.js(shown), old)
        late.clear()

        # One file is very slow: the kept version is given after a short wait. The new one is for the next opening.
        held.add('/js/version.js')
        started = time.time()
        page.open(url)
        equal([page.js(shown), time.time() - started < 12], [old, True])
        given_up.set()
        released.set()
        held.clear()
        browser.wait("(caches.keys().then((names) => { window.names = names.filter((n) => n.startsWith('garden-home-app-')); }), window.names?.length === 2)", 'the new version to arrive')
        page.open(url)
        equal(page.js(shown), ['1', f'Version {VERSION}+1'])

        # With a good connection, a new version is given at once, and the former one is erased.
        publish(2)
        page.open(url)
        equal(page.js(shown), ['2', f'Version {VERSION}+2'])
        browser.wait("(caches.keys().then((names) => { window.names = names.filter((n) => n.startsWith('garden-home-app-')); }), window.names?.length === 1)", 'a single version to be kept')

        # A file changed on the device, whatever the reason, is replaced as well.
        page.js("caches.keys().then((names) => caches.open(names.find((n) => n.startsWith('garden-home-app-')))).then((c) => c.put('js/version.js', new Response(\"export const VERSION = 'x';\", { headers: { 'Content-Type': 'text/javascript' } }))).then(() => { window.changed = true; })")
        browser.wait('window.changed', 'the file to be changed')
        page.open(url)
        equal(page.js(shown), ['2', f'Version {VERSION}+2'])

        # Offline, the whole version is there.
        site.close()
        site = None
        page.open(url)
        equal(page.js(shown), ['2', f'Version {VERSION}+2'])
    finally:
        released.set()
        given_up.set()
        if site:
            site.close()
        shutil.rmtree(folder, ignore_errors=True)


def run(browser_class, scenario, again=''):
    browser, started, lost = None, time.time(), False
    try:
        browser = browser_class()
        scenario(browser)
        result, ok = 'OK    ', True
    except Exception as error:
        result, ok = 'FAIL  ', False
        reason = traceback.format_exc()
        lost = isinstance(error, DamagedCommand)
        if browser and isinstance(error, TimeoutError):
            try:
                lost = browser.lost_command()
                reason += f'When it stopped answering:\n{browser.silence()}\n'
            except Exception:  # it must not hide the reason of the failure
                reason += f'Nothing more is known:\n{traceback.format_exc()}'
    finally:
        if browser:
            browser.close()
    # Only once, and only with the proof that the app is not concerned: any other failure stays one.
    if lost and not again:
        return run(browser_class, scenario, ', second try: the driver had damaged a command')
    text = f'{result} {browser_class.__name__}: {scenario.__name__} ({time.time() - started:.0f} s){again}'
    return text if ok else f'{text}\n{reason}', ok


SCENARIOS = (unit_tests, everyday_use, areas, items, item_list, item_page, rooms, groups, usual_groups, tasks, by_place, journal, agenda, seasons, durations, slots, templates, guide, guide_tab, task_updates, people, filters, weather, calendar, backup, drawing, doors, gates, fences, bends, gutters, roofs, readable_plan, imported_plan, linked_shapes, background_picture, problems, parts, fittings, model, search, add_here, stacked_levels, photos, two_phones, updates)


def main(names):
    if unknown := set(names) - set(BROWSERS):
        sys.exit(f"Unknown browser: {', '.join(sorted(unknown))}. Choose from: {', '.join(BROWSERS)}.")
    missing = {name: reason for name in names or BROWSERS if (reason := BROWSERS[name].missing())}
    # Browsers leave files behind: a single folder holds everything, and goes away at the end.
    with tempfile.TemporaryDirectory(prefix='garden-home-tests-', ignore_cleanup_errors=True) as folder:
        tempfile.tempdir = os.environ['TMPDIR'] = folder
        outcomes = []
        for name in names or BROWSERS:
            if name in missing:
                continue
            browser = BROWSERS[name]
            with ThreadPoolExecutor(max_workers=browser.parallel) as pool:
                outcomes += pool.map(lambda scenario, browser=browser: run(browser, scenario), SCENARIOS)
    tempfile.tempdir = None
    for text, _ in outcomes:
        print(text)
    for name, reason in missing.items():
        print(f'NOT TESTED in {name}: {reason}')
    sys.exit(not outcomes or not all(ok for _, ok in outcomes) or bool(names and missing))


if __name__ == '__main__':
    main(sys.argv[1:])
