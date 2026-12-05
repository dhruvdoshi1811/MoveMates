// Wizard state helpers for /post: defaults, draft storage, validation, formatting, API payload.

export const STEPS = ['Job basics', 'Place & items', 'Budget & review'];
export const MAX_ITEMS = 50;

export const JOB_TYPE_OPTIONS = [
  { value: 'packing', label: 'Packing', icon: '📦', hint: 'Boxing things up' },
  { value: 'loading', label: 'Loading', icon: '⬆', hint: 'Into or out of a vehicle' },
  { value: 'hauling', label: 'Hauling', icon: '🚚', hint: 'Moving items across town' },
  { value: 'full_move', label: 'Full move', icon: '🏠', hint: 'Pack, load and haul' },
];

export const ACCESS_OPTIONS = [
  { value: 'ground', label: 'Ground' },
  { value: 'elevator', label: 'Elevator' },
  { value: 'stairs', label: 'Stairs' },
];

export const newItem = () => ({ id: Math.random().toString(36).slice(2), name: '', quantity: 1 });
const emptyPlace = () => ({ address: '', access: 'ground', floor: 0 });

export const emptyForm = () => ({
  title: '',
  type: '',
  date: '',
  time: '',
  estimatedHours: 2,
  helpersNeeded: 2,
  pickup: emptyPlace(),
  dropoff: emptyPlace(),
  items: [newItem()],
  vehicleNeeded: false,
  photos: [],
  notes: '',
  budgetPerHelper: '',
});

/** True when the user has typed anything worth restoring. */
export function isDirty(form) {
  if (!form) return false;
  return Boolean(
    form.title ||
      form.type ||
      form.date ||
      form.time ||
      form.pickup?.address ||
      form.dropoff?.address ||
      form.items?.some((i) => i.name) ||
      form.photos?.length ||
      form.notes ||
      form.budgetPerHelper,
  );
}

// ---- Draft (sessionStorage, so a refresh doesn't lose the form) ----
export const draftKeyFor = (userId) => `mm:postJobDraft:${userId}`;

export function loadDraft(key) {
  try {
    const saved = JSON.parse(sessionStorage.getItem(key) || 'null');
    if (!saved || typeof saved !== 'object') return null;
    const base = emptyForm();
    const items =
      Array.isArray(saved.items) && saved.items.length
        ? saved.items.map((item) => ({ ...newItem(), ...item }))
        : base.items;
    return {
      ...base,
      ...saved,
      pickup: { ...base.pickup, ...saved.pickup },
      dropoff: { ...base.dropoff, ...saved.dropoff },
      items,
      photos: Array.isArray(saved.photos) ? saved.photos : [],
    };
  } catch {
    return null;
  }
}

export function saveDraft(key, form) {
  try {
    sessionStorage.setItem(key, JSON.stringify(form));
  } catch {
    /* storage full or disabled: the draft just won't survive a refresh */
  }
}

export function clearDraft(key) {
  try {
    sessionStorage.removeItem(key);
  } catch {
    /* ignore */
  }
}

// ---- Dates & formatting ----

/** Today's local date as YYYY-MM-DD (date input `min`). */
export function todayISO() {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
}

/** The job's start as a Date (browser's local time), or null. */
export function startDate(form) {
  if (!form.date || !form.time) return null;
  const d = new Date(`${form.date}T${form.time}`);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Same peak windows as the server's pricing formula. Takes "YYYY-MM-DD". */
export function peakWeekLabel(dateStr) {
  if (!dateStr) return null;
  const [, month, day] = dateStr.split('-').map(Number);
  if (month === 5 && day >= 1 && day <= 20) return 'move-out week';
  if (month === 8 && day >= 10) return 'move-in week';
  return null;
}

export const formatDay = (dateStr) =>
  new Date(`${dateStr}T12:00`).toLocaleDateString('en-US', { month: 'long', day: 'numeric' });

export const formatHours = (h) => `${h} hr${h === 1 ? '' : 's'}`;

export const money = (n) => `$${Number(n).toLocaleString('en-US', { maximumFractionDigits: 2 })}`;

export function formatWhen(form) {
  const start = startDate(form);
  if (!start) return '—';
  const end = new Date(start.getTime() + form.estimatedHours * 60 * 60 * 1000);
  const time = (d) => d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  const day = start.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  return `${day} · ${time(start)}–${time(end)}`;
}

export function ordinal(n) {
  const suffixes = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return `${n}${suffixes[(v - 20) % 10] || suffixes[v] || suffixes[0]}`;
}

export function accessSummary(place) {
  if (place.access === 'ground') return 'Ground floor';
  return `${ordinal(place.floor)} floor, ${place.access === 'elevator' ? 'elevator' : 'no elevator'}`;
}

/** Floors climbed by stairs at pickup + drop-off (used for the price suggestion). */
export const stairsFlights = (form) =>
  [form.pickup, form.dropoff].reduce(
    (sum, place) => sum + (place.access === 'stairs' ? Number(place.floor) || 0 : 0),
    0,
  );

// ---- Validation ----

/** Errors for one step, keyed by field ('title', 'pickup.address', 'items', …). */
export function validateStep(step, form) {
  const errors = {};
  if (step === 1) {
    const title = form.title.trim();
    if (title.length < 3) errors.title = 'Give your job a short title (at least 3 characters).';
    else if (title.length > 80) errors.title = 'Keep the title under 80 characters.';
    if (!form.type) errors.type = 'Pick the kind of help you need.';
    if (!form.date) errors.date = 'Pick a date.';
    if (!form.time) errors.time = 'Pick a start time.';
    const start = startDate(form);
    if (form.date && form.time && (!start || start <= new Date())) {
      errors.date = 'Pick a date and time in the future.';
    }
  }
  if (step === 2) {
    for (const key of ['pickup', 'dropoff']) {
      if (form[key].address.trim().length < 5) {
        errors[`${key}.address`] = 'Enter a full street address, including the number.';
      }
    }
    if (!form.items.some((item) => item.name.trim())) {
      errors.items = 'Add at least one item so helpers know what to expect.';
    }
  }
  if (step === 3) {
    const budget = Number(form.budgetPerHelper);
    if (form.budgetPerHelper === '' || !Number.isFinite(budget) || budget <= 0) {
      errors.budgetPerHelper = 'Enter how much each helper earns for this job.';
    } else if (budget > 5000) {
      errors.budgetPerHelper = 'Budget must be $5,000 or less.';
    }
  }
  return errors;
}

/** First step (1..upTo) with a problem, or null. */
export function firstInvalidStep(form, upTo = 3) {
  for (let step = 1; step <= upTo; step += 1) {
    if (Object.keys(validateStep(step, form)).length) return step;
  }
  return null;
}

/** Server error path (e.g. 'items.0.name') -> this form's error key. */
export function errorKeyFor(path) {
  if (path.startsWith('items')) return 'items';
  if (path.startsWith('pickup')) return 'pickup.address';
  if (path.startsWith('dropoff')) return 'dropoff.address';
  return path.split('.')[0];
}

/** Which wizard step a field lives on. */
export function stepForField(key) {
  const root = key.split('.')[0];
  if (['title', 'type', 'date', 'time', 'estimatedHours', 'helpersNeeded'].includes(root)) return 1;
  if (['pickup', 'dropoff', 'items', 'photos', 'notes', 'vehicleNeeded'].includes(root)) return 2;
  return 3;
}

// ---- API payload ----
const placePayload = (place) => ({
  address: place.address.trim(),
  access: place.access,
  floor: place.access === 'ground' ? 0 : Number(place.floor) || 0,
});

export function toPayload(form) {
  return {
    title: form.title.trim(),
    type: form.type,
    date: startDate(form).toISOString(),
    estimatedHours: form.estimatedHours,
    helpersNeeded: form.helpersNeeded,
    pickup: placePayload(form.pickup),
    dropoff: placePayload(form.dropoff),
    items: form.items
      .filter((item) => item.name.trim())
      .map((item) => ({ name: item.name.trim(), quantity: item.quantity })),
    photos: form.photos,
    vehicleNeeded: form.vehicleNeeded,
    budgetPerHelper: Number(form.budgetPerHelper),
    notes: form.notes.trim(),
  };
}