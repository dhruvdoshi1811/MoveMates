// Champaign (America/Chicago) calendar helpers. The server runs in UTC on Render, so any
// "which day is this job on" logic must go through these instead of Date#getDate().
export const CAMPUS_TIME_ZONE = 'America/Chicago';

const partsFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: CAMPUS_TIME_ZONE,
  hourCycle: 'h23',
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  hour: 'numeric',
  minute: 'numeric',
});

/** { year, month (1-12), day, hour, minute } of `date` on a Champaign wall clock. */
export function campusParts(date) {
  return Object.fromEntries(
    partsFormatter
      .formatToParts(date)
      .filter((p) => p.type !== 'literal')
      .map((p) => [p.type, Number(p.value)]),
  );
}

/** Minutes Champaign time is ahead of UTC at `date` (-300 in summer, -360 in winter). */
export function campusOffsetMinutes(date) {
  const p = campusParts(date);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
  return Math.round((asUtc - Math.floor(date.getTime() / 60000) * 60000) / 60000);
}

/** The instant of midnight in Champaign on year-month-day (month 1-12; day may overflow). */
export function campusMidnight(year, month, day) {
  const wall = Date.UTC(year, month - 1, day);
  // Use the offset at the target day itself (DST changes between now and then).
  return new Date(wall - campusOffsetMinutes(new Date(wall + 12 * 3600000)) * 60000);
}

const pad = (n) => String(n).padStart(2, '0');

/** "YYYY-MM-DD" of `date` in Champaign. */
export function campusDayKey(date) {
  const p = campusParts(date);
  return `${p.year}-${pad(p.month)}-${pad(p.day)}`;
}

export const dayKey = (year, month, day) => `${year}-${pad(month)}-${pad(day)}`;
