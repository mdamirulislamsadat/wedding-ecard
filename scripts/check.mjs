// Self-check for the countdown and calendar logic: `npm run check`
import assert from 'node:assert/strict';
import { countdown, googleCalendarUrl, ics, bnDigits } from '../src/lib.js';
import { events } from '../src/event-config.js';

const h = events.holud;
// Exactly 1 day, 2 h, 3 min, 4 s before 7:00 PM Dhaka (= 13:00 UTC)
assert.deepEqual(countdown(h, Date.parse('2026-10-13T10:56:56Z')).parts, [1, 2, 3, 4]);
assert.equal(countdown(h, Date.parse('2026-10-14T13:00:00Z')).state, 'during');
assert.equal(countdown(h, Date.parse('2026-10-14T16:59:59Z')).state, 'during');
assert.equal(countdown(h, Date.parse('2026-10-14T17:00:00Z')).state, 'after');

const g = new URL(googleCalendarUrl(h));
assert.equal(g.searchParams.get('dates'), '20261014T190000/20261014T230000');
assert.equal(g.searchParams.get('ctz'), 'Asia/Dhaka');
assert.equal(g.searchParams.get('text'), h.title);

const r = ics(events.reception, '20261001T000000Z');
assert.match(r, /DTSTART:20261016T133000Z\r\n/); // 7:30 PM Dhaka
assert.match(r, /DTEND:20261016T170000Z\r\n/);
assert.match(r, /LOCATION:Gulshan Shooting Club\\, Gulshan\\, Dhaka/);

assert.equal(bnDigits('14:05'), '১৪:০৫');
console.log('check ok');
