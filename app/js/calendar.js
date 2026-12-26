// The coming tasks as a calendar file (iCalendar, RFC 5545), for the calendar of the phone.
import { addTo } from './days.js';
import { plan } from './planning.js';

// The next day of each task. What should already be done is put on today; what has no date and is not in a season is left out.
/**
 * @param {Home} home
 * @param {string} today
 * @returns {{ task: Task, day: string }[]}
 */
export function dated(home, today) {
  const { late, now, coming, later } = plan(home, today);
  return [...late, ...now, ...coming, ...later].flatMap(({ task, day, bound }) => {
    if (!day) return [];
    return [{ task, day: day < today || bound === 'until' ? today : day }];
  });
}

/** @param {string} text */
const escaped = (text) => text.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n').replace(/\p{Cc}/gu, ' ');

// A line holds at most 75 bytes. The rest goes on the next one, after a space. A character is never cut.
/** @param {string} line */
function folded(line) {
  const size = (/** @type {string} */ text) => new TextEncoder().encode(text).length;
  const lines = [''];
  for (const character of line) {
    if (size(lines[lines.length - 1] + character) > 75) lines.push(' ');
    lines[lines.length - 1] += character;
  }
  return lines.join('\r\n');
}

// An event lasts the whole day, with a reminder at 9. It keeps the identifier of its task: a calendar can then replace the one it has,
// as SEQUENCE grows from one file to the next.
/**
 * @param {{ id: string, day: string, title: string, notes: string }[]} events
 * @param {string} now date and time in ISO format
 */
export function calendarFile(events, now) {
  const compact = (/** @type {string} */ day) => day.replaceAll('-', '');
  const lines = events.flatMap(({ id, day, title, notes }) => [
    'BEGIN:VEVENT', `UID:${escaped(id)}@garden-home`, `DTSTAMP:${now.replace(/[-:]|\.\d+/g, '')}`, `SEQUENCE:${Math.floor(Date.parse(now) / 60000)}`,
    `DTSTART;VALUE=DATE:${compact(day)}`, `DTEND;VALUE=DATE:${compact(addTo(day, 1, 'day'))}`, 'TRANSP:TRANSPARENT', `SUMMARY:${escaped(title)}`,
    ...(notes ? [`DESCRIPTION:${escaped(notes)}`] : []),
    'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escaped(title)}`, 'TRIGGER:PT9H', 'END:VALARM', 'END:VEVENT',
  ]);
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Garden & Home//garden-home//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', ...lines, 'END:VCALENDAR', ''].map(folded).join('\r\n');
}
