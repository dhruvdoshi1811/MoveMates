import { JOB_TYPE_OPTIONS, accessSummary, money } from '../PostJob/postJobForm';

export { JOB_TYPE_OPTIONS, money };

export const CAMPUS = { lat: 40.1092, lng: -88.2272 };
export const PAGE_SIZE = 20;
export const MAX_DISTANCE = 25; // slider max; at max we don't filter by distance

const TYPE_LABELS = Object.fromEntries(JOB_TYPE_OPTIONS.map((o) => [o.value, o.label]));
const TYPE_ICONS = Object.fromEntries(JOB_TYPE_OPTIONS.map((o) => [o.value, o.icon]));
export const typeLabel = (type) => TYPE_LABELS[type] || type;
export const typeIcon = (type) => TYPE_ICONS[type] || '📦';

export const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

export const DATE_OPTIONS = [
  { value: 'all', label: 'Any time' },
  { value: 'today', label: 'Today' },
  { value: 'week', label: 'This week' },
];
export const PAY_OPTIONS = [0, 15, 20, 25];
export const SORT_OPTIONS = [
  { value: 'soonest', label: 'Soonest first' },
  { value: 'pay', label: 'Highest pay' },
  { value: 'distance', label: 'Nearest first' },
];

const time = (d) => d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

/** "Sat, Dec 12" */
export const formatDay = (date) =>
  new Date(date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

/** "Sat, Dec 12 · 10:00 AM–1:00 PM" */
export function formatWindow(job) {
  const start = new Date(job.date);
  const end = new Date(start.getTime() + job.estimatedHours * 60 * 60 * 1000);
  return `${formatDay(start)} · ${time(start)}–${time(end)}`;
}

export const perHour = (n) => `${money(Math.round(n))}/hr`;

/** Short access tag for a card, or null for ground floor. */
export function accessTag(place) {
  if (!place || place.access === 'ground' || !place.floor) {
    return place?.access === 'elevator' ? 'Elevator' : null;
  }
  return place.access === 'elevator' ? 'Elevator' : accessSummary(place);
}

/** Flights of stairs the helper may have to carry things (largest of pickup / drop-off). */
export const stairsFlights = (job) =>
  Math.max(
    0,
    ...[job.pickup, job.dropoff].map((p) => (p?.access === 'stairs' ? Number(p.floor) || 0 : 0)),
  );

// ---- Offer status ----
export const OFFER_STATUS = {
  pending: { label: 'Pending poster review', tone: 'warning' },
  accepted: { label: 'Accepted', tone: 'success' },
  declined: { label: 'Not selected', tone: 'neutral' },
  withdrawn: { label: 'Withdrawn', tone: 'neutral' },
};

// ---- Filters <-> URL query string ----
// URL keys: date=today|week, types=packing,hauling, vehicle=1, dist=<miles>, minPay=<$/hr>,
//           sort=pay|distance, view=map, near=1

export function readFilters(searchParams) {
  const date = searchParams.get('date');
  const types = (searchParams.get('types') || '').split(',').filter((t) => TYPE_LABELS[t]);
  const dist = Number(searchParams.get('dist'));
  const minPay = Number(searchParams.get('minPay'));
  const sort = searchParams.get('sort');
  return {
    dateRange: ['today', 'week'].includes(date) ? date : 'all',
    types,
    vehicle: searchParams.get('vehicle') === '1',
    maxDistance: dist > 0 && dist < MAX_DISTANCE ? dist : null,
    minPay: minPay > 0 ? minPay : null,
    sort: SORT_OPTIONS.some((o) => o.value === sort) ? sort : 'soonest',
  };
}

/** Returns new URLSearchParams with `patch` applied (null/false/'all'/[] removes a key). */
export function writeFilters(searchParams, patch) {
  const next = new URLSearchParams(searchParams);
  const set = (key, value) => (value ? next.set(key, String(value)) : next.delete(key));
  if ('dateRange' in patch) set('date', patch.dateRange === 'all' ? null : patch.dateRange);
  if ('types' in patch) set('types', patch.types.join(','));
  if ('vehicle' in patch) set('vehicle', patch.vehicle ? 1 : null);
  if ('maxDistance' in patch) set('dist', patch.maxDistance);
  if ('minPay' in patch) set('minPay', patch.minPay);
  if ('sort' in patch) set('sort', patch.sort === 'soonest' ? null : patch.sort);
  return next;
}

export const FILTER_KEYS = ['date', 'types', 'vehicle', 'dist', 'minPay'];

export function clearFilters(searchParams) {
  const next = new URLSearchParams(searchParams);
  FILTER_KEYS.forEach((k) => next.delete(k));
  return next;
}

/** Active-filter chips: [{ key, label, patch }] where `patch` removes that filter. */
export function activeFilterChips(filters) {
  const chips = [];
  if (filters.dateRange !== 'all') {
    chips.push({
      key: 'date',
      label: filters.dateRange === 'today' ? 'Today' : 'This week',
      patch: { dateRange: 'all' },
    });
  }
  filters.types.forEach((t) =>
    chips.push({
      key: `type-${t}`,
      label: typeLabel(t),
      patch: { types: filters.types.filter((x) => x !== t) },
    }),
  );
  if (filters.vehicle)
    chips.push({ key: 'vehicle', label: 'Vehicle needed', patch: { vehicle: false } });
  if (filters.maxDistance) {
    chips.push({
      key: 'dist',
      label: `Within ${filters.maxDistance} mi`,
      patch: { maxDistance: null },
    });
  }
  if (filters.minPay) {
    chips.push({ key: 'minPay', label: `$${filters.minPay}+/hr`, patch: { minPay: null } });
  }
  return chips;
}

export function toApiParams(filters, coords, page) {
  return {
    dateRange: filters.dateRange,
    types: filters.types.length ? filters.types.join(',') : undefined,
    vehicle: filters.vehicle ? 1 : undefined,
    maxDistance: filters.maxDistance || undefined,
    minPay: filters.minPay || undefined,
    sort: filters.sort,
    lat: coords?.lat,
    lng: coords?.lng,
    page,
    pageSize: PAGE_SIZE,
  };
}
