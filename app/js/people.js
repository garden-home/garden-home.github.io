// The people who look after the home, and those from outside, such as a craftsman. The changes work as in model.js.
import { erase, find } from './model.js';
import { AppError } from './errors.js';
import { newId, now, present, stamp } from './records.js';
import { compare, fold, spaced } from './text.js';

/** @type {(home: Home) => Person[]} the household first, then by name */
export const peopleOf = (home) => present(home.people ?? []).sort((x, y) => Number(Boolean(x.outside)) - Number(Boolean(y.outside)) || compare(fold(x.name), fold(y.name)) || compare(x.id, y.id));

// What a deleted person did still tells their name.
/** @type {(home: Home, id: string | undefined) => Person | undefined} */
export const personOf = (home, id) => (id ? home.people?.find((person) => person.id === id) : undefined);

// Who a task or a problem is for: nobody any more once this person is deleted.
/** @type {(home: Home, record: Assigned) => Person | undefined} */
export function assignedTo(home, { forId }) {
  const person = personOf(home, forId);
  return person?.deletedAt ? undefined : person;
}

// Who did something that is ticked on the device of "me": someone from outside has no device of their own.
/** @type {(home: Home, record: Assigned, me: Person | null) => string} */
export function doerOf(home, record, me) {
  const person = assignedTo(home, record);
  return (person?.outside ? person : me)?.id ?? '';
}

// Without an id, adds the person. Returns its id.
/** @type {(home: Home, id: string | null, fields: { name: string, outside: boolean, trade?: string }) => string} */
export function savePerson(home, id, { name, outside, trade = '' }) {
  if (!spaced(name)) throw new AppError('nameRequired');
  /** @type {Person} */
  const person = id ? find(home.people ?? [], id) : { id: newId(), name: '', updatedAt: now() };
  person.name = spaced(name);
  if (outside) person.outside = true;
  else delete person.outside;
  if (outside && spaced(trade)) person.trade = spaced(trade);
  else delete person.trade;
  if (id) stamp(person);
  else (home.people ??= []).push(person);
  return person.id;
}

/** @type {(home: Home, id: string) => void} */
export const deletePerson = (home, id) => erase(find(home.people ?? [], id));
