/**
 * Suggested price for a job (GET /api/jobs/price-suggestion). Simple on purpose, so we can
 * explain it to posters:
 *   perHour   = $18 + $2 per flight of stairs (max 4) + $4 if a vehicle is needed + $3 in a peak week
 *   perHelper = perHour × hours (rounded); suggested range = perHelper ± $5
 * Peak weeks (Champaign time): May 1–20 (move-out) and Aug 10–31 (move-in).
 */
export const BASE_RATE = 18;
export const STAIRS_RATE = 2;
export const MAX_STAIRS_FLIGHTS = 4;
export const VEHICLE_RATE = 4;
export const PEAK_RATE = 3;
export const RANGE = 5;

export const PEAK_WINDOWS = [
  { month: 5, from: 1, to: 20, label: 'move-out week' },
  { month: 8, from: 10, to: 31, label: 'move-in week' },
];

const champaignDate = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Chicago',
  month: 'numeric',
  day: 'numeric',
});

/** The peak window a date falls in (in Champaign time), or null. */
export function peakWindow(date) {
  if (!date) return null;
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return null;
  const parts = Object.fromEntries(champaignDate.formatToParts(d).map((p) => [p.type, p.value]));
  const month = Number(parts.month);
  const day = Number(parts.day);
  return PEAK_WINDOWS.find((w) => w.month === month && day >= w.from && day <= w.to) || null;
}

export const isPeakWeek = (date) => peakWindow(date) !== null;

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

function joinList(parts) {
  if (parts.length < 2) return parts.join('');
  return `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
}

export function suggestPrice({ hours, helpers = 1, stairsFloors = 0, vehicleNeeded = false, date }) {
  const flights = Math.max(0, Math.floor(stairsFloors));
  const peak = peakWindow(date);
  const perHour =
    BASE_RATE +
    STAIRS_RATE * Math.min(flights, MAX_STAIRS_FLIGHTS) +
    (vehicleNeeded ? VEHICLE_RATE : 0) +
    (peak ? PEAK_RATE : 0);
  const perHelper = Math.round(perHour * hours);

  const factors = [plural(hours, 'hr')];
  if (flights > 0) factors.push(`${plural(flights, 'flight')} of stairs`);
  if (vehicleNeeded) factors.push('a vehicle');
  if (peak) factors.push(`${peak.label} demand`);

  return {
    low: Math.max(1, perHelper - RANGE),
    high: perHelper + RANGE,
    perHour,
    perHelper,
    total: perHelper * helpers,
    peakWeek: Boolean(peak),
    reason: `Based on ${joinList(factors)}.`,
  };
}