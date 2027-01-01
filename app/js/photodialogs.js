// The photos of an item, a problem or something done: on its page, then seen large.
import { icon, rowText } from './components.js';
import { attempt, errorText, formatDay, photoOf, photos, store, syncer } from './context.js';
import { $, button, closeDialog, el, showDialog, toast } from './dom.js';
import { readPhoto } from './filedialogs.js';
import { t } from './i18n.js';
import { addPhoto, deletedPhotos, deletePhoto, MOST } from './photos.js';
import { newId, photosAbout } from './records.js';
import { ask, heading } from './sheets.js';

const SMALL = 192; // pixels

/** @typedef {Item | Problem | Entry} Owner */

// Drawn on a canvas: an image element would need a looser Content-Security-Policy. "side" makes it a square, cut around its middle.
/** @type {(canvas: HTMLCanvasElement, blob: Blob, side?: number) => Promise<void>} */
async function show(canvas, blob, side = 0) {
  const image = await globalThis.createImageBitmap(blob);
  const least = Math.min(image.width, image.height);
  const [width, height] = side ? [least, least] : [image.width, image.height];
  Object.assign(canvas, side ? { width: side, height: side } : { width, height });
  canvas.getContext('2d')?.drawImage(image, (image.width - width) / 2, (image.height - height) / 2, width, height, 0, 0, canvas.width, canvas.height);
  image.close();
}

// What is put on the page of a record. "again" shows this page again, and "opener" is the button of this page
// that adds one, if it has its own. One that is only on another device is received once it is touched.
/** @type {(owner: Owner, again: () => void, opener?: HTMLElement) => HTMLElement[]} */
export function photoSection(owner, again, opener) {
  const all = photosAbout(store.state, owner.id);
  const seen = all.map((photo, i) => {
    const canvas = el('canvas', { width: 1, height: 1 });
    const node = el('button', { type: 'button', className: 'photo', ariaLabel: t('photo.open', i + 1, formatDay(photo.createdAt.slice(0, 10))), onclick: () => openPhoto(owner, photo, again) }, icon('picture'), canvas);
    photos.get(photo.id).then(async (kept) => {
      if (!kept) return;
      await show(canvas, kept.blob, SMALL);
      node.classList.add('shown');
    }).catch(() => {}); // it says why once it is opened
    return node;
  });
  const file = el('input', { type: 'file', accept: 'image/*', multiple: true, hidden: true, onchange: () => add(owner, file, again) });
  if (opener) Object.assign(opener, { hidden: all.length >= MOST, onclick: () => file.click() });
  return [
    ...(all.length ? [el('h3', { className: 'section', textContent: t('photo.title') }), el('div', { className: 'photos' }, ...seen),
      el('p', { className: 'help', textContent: syncer.config ? t('photo.shared') : t('photo.onlyHere') })] : []),
    ...(opener ? [file] : all.length < MOST ? [el('div', { className: 'group' }, el('button', { type: 'button', className: 'row', onclick: () => file.click() }, icon('camera'), rowText(t('photo.add')))), file] : []),
  ];
}

/** @type {(owner: Owner, input: HTMLInputElement, again: () => void) => Promise<void>} */
async function add(owner, input, again) {
  for (const file of [...(input.files ?? [])]) {
    const read = await readPhoto(file);
    if (!read) break;
    const id = newId();
    try { await photos.put({ id, blob: read.blob }); } catch (error) { toast(errorText(error)); break; }
    if (!attempt((home) => addPhoto(home, { id, about: owner.id, width: read.width, height: read.height }))) {
      photos.remove(id).catch(() => {});
      break;
    }
  }
  if (!input.isConnected) return; // another page was opened meanwhile
  const told = $('#toast');
  again();
  if (told) $('dialog').append(told);
}

/** @type {(owner: Owner, photo: Photo, again: () => void) => void} */
function openPhoto(owner, photo, again) {
  const canvas = el('canvas', { width: photo.width, height: photo.height, className: 'large', hidden: true });
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', owner.name);
  const status = el('p', { className: 'help', textContent: t('photo.receiving') });
  status.setAttribute('role', 'status');
  showDialog(
    heading(owner.name, formatDay(photo.createdAt.slice(0, 10))),
    canvas, status,
    el('div', { className: 'actions' },
      button(t('common.delete'), () => ask(syncer.config ? t('photo.confirmDeleteShared') : t('photo.confirmDelete'), t('common.delete'), () => {
        if (attempt((home) => deletePhoto(home, photo.id))) photos.remove(photo.id).catch(() => {}); // tried again the next time the app is opened
        again();
      }), 'danger-text'),
      button(t('common.close'), () => { closeDialog(); again(); }, 'primary')));
  photoOf(photo.id).then(async (blob) => {
    if (!blob) { status.textContent = t('photo.elsewhere'); return; }
    await show(canvas, blob);
    canvas.hidden = false;
    status.remove();
  }).catch((error) => { status.textContent = errorText(error); });
}

// Those that were deleted, here or on another device.
export async function forgetPhotos() {
  try {
    for (const { id } of deletedPhotos(store.state)) await photos.remove(id);
  } catch { /* tried again the next time */ }
}
