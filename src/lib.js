// Pure helpers (no DOM) — shared by the page, the build (.ics files) and scripts/check.mjs.

// Countdown to an event. Times carry their own +06:00 offset, so this is timezone-proof.
export function countdown(ev, now = Date.now()) {
  const start = Date.parse(ev.start), end = Date.parse(ev.end);
  if (now >= end) return { state: 'after' };
  if (now >= start) return { state: 'during' };
  const t = Math.floor((start - now) / 1000);
  return { state: 'before', parts: [Math.floor(t / 86400), Math.floor((t % 86400) / 3600), Math.floor((t % 3600) / 60), t % 60] };
}

export const bnDigits = (s) => String(s).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[d]);

// "2026-10-14T19:00:00+06:00" -> "20261014T190000" (wall-clock time; Google gets ctz=Asia/Dhaka)
const wall = (iso) => iso.slice(0, 19).replace(/[-:]/g, '');
// -> "20261014T130000Z" (UTC, for .ics — no timezone table needed)
const utc = (iso) => new Date(iso).toISOString().replace(/[-:]|\.\d{3}/g, '');

export function googleCalendarUrl(ev) {
  return 'https://calendar.google.com/calendar/render?' + new URLSearchParams({
    action: 'TEMPLATE',
    text: ev.title,
    dates: `${wall(ev.start)}/${wall(ev.end)}`,
    ctz: 'Asia/Dhaka',
    details: ev.details,
    location: ev.location,
  });
}

const esc = (s) => s.replace(/[\\;,]/g, (c) => '\\' + c).replace(/\n/g, '\\n');

export function ics(ev, stamp = utc(new Date().toISOString())) {
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//raisa-weds-sudais//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${ev.id}-2026@raisa-weds-sudais`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${utc(ev.start)}`,
    `DTEND:${utc(ev.end)}`,
    `SUMMARY:${esc(ev.title)}`,
    `DESCRIPTION:${esc(ev.details)}`,
    `LOCATION:${esc(ev.location)}`,
    'END:VEVENT', 'END:VCALENDAR', '',
  ].join('\r\n');
}
