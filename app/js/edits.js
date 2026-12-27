// The changes made to the plan, which can be undone and done again while the app is open.
import { store } from './context.js';
import { restore, snapshot } from './drawing.js';

/** @typedef {{ past: string[], future: string[], known: string }} Trail */
/** @type {Trail} */
let trail = { past: [], future: [], known: '' }; // "known" is the plan after the last change made here

// If the change fails, or cannot be saved, there is nothing to undo.
/** @param {(home: Home, before: string) => Trail} work */
function apply(work) {
  const before = trail;
  try {
    store.change((home) => { trail = work(home, snapshot(home)); }); // set at once: the screen is drawn again before this returns
  } catch (error) {
    trail = before;
    throw error;
  }
}

// Like store.change. What changed elsewhere meanwhile, such as an imported backup, cannot be undone from here.
/** @param {(home: Home) => void} action */
export const change = (action) => apply((home, before) => {
  const { past, future } = before === trail.known ? trail : { past: [], future: [] };
  action(home);
  const known = snapshot(home);
  return known === before ? { past, future, known } : { past: [...past, before].slice(-100), future: [], known };
});

const untouched = () => snapshot(store.state) === trail.known;
export const canUndo = () => trail.past.length > 0 && untouched();
export const canRedo = () => trail.future.length > 0 && untouched();

export const undo = () => apply((home, before) => {
  restore(home, trail.past[trail.past.length - 1]);
  return { past: trail.past.slice(0, -1), future: [...trail.future, before], known: snapshot(home) };
});
export const redo = () => apply((home, before) => {
  restore(home, trail.future[trail.future.length - 1]);
  return { past: [...trail.past, before], future: trail.future.slice(0, -1), known: snapshot(home) };
});
