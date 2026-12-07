// Shared labels for Anshul's pages (My jobs, poster job page, crew, reviews, profiles).

export const JOB_STATUS = {
  open: { label: 'Open', tone: 'primary' },
  confirmed: { label: 'Helpers confirmed', tone: 'success' },
  in_progress: { label: 'In progress', tone: 'warning' },
  completed: { label: 'Completed', tone: 'success' },
  cancelled: { label: 'Cancelled', tone: 'danger' },
};

/** Order of the sections on /my-jobs. */
export const STATUS_SECTIONS = [
  { status: 'open', title: 'Open', empty: 'Waiting for helpers to apply.' },
  { status: 'confirmed', title: 'Confirmed' },
  { status: 'in_progress', title: 'In progress' },
  { status: 'completed', title: 'Completed' },
  { status: 'cancelled', title: 'Cancelled' },
];

export const VEHICLE_LABELS = {
  none: 'No vehicle',
  sedan: 'Sedan',
  suv: 'SUV',
  truck: 'Pickup truck or van',
};

export const SKILL_LABELS = {
  packing: 'Packing',
  lifting: 'Heavy lifting',
  assembly: 'Furniture assembly',
  driving: 'Driving',
};

export const DAY_LABELS = {
  M: 'Mon',
  T: 'Tue',
  W: 'Wed',
  Th: 'Thu',
  F: 'Fri',
  Sa: 'Sat',
  Su: 'Sun',
};

export const formatTime = (date) =>
  new Date(date).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

/** "Dec 2026" */
export const formatMonth = (date) =>
  new Date(date).toLocaleDateString('en-US', { month: 'short', year: 'numeric' });

/** "2 hours ago", "just now", "Dec 4" */
export function timeAgo(date, now = Date.now()) {
  const seconds = Math.round((now - new Date(date).getTime()) / 1000);
  if (seconds < 60) return 'just now';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days} day${days === 1 ? '' : 's'} ago`;
  return new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}
