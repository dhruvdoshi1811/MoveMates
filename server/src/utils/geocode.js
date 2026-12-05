import { config } from '../config/env.js';
import { HttpError } from '../middleware/error.js';

const NOMINATIM_URL = 'https://nominatim.openstreetmap.org/search';
// Champaign County, IL as "west,north,east,south". bounded=1 keeps results inside it.
const CHAMPAIGN_COUNTY_VIEWBOX = '-88.47,40.41,-87.92,39.87';
const MIN_INTERVAL_MS = 1100; // Nominatim usage policy: at most 1 request per second
const MAX_CACHE_SIZE = 1000;

const cache = new Map(); // normalized address -> { lat, lng }
let queue = Promise.resolve();
let lastRequestAt = 0;

const normalize = (address) => address.trim().toLowerCase().replace(/\s+/g, ' ');

/** Runs lookups one at a time, at least MIN_INTERVAL_MS apart. */
function throttled(fn) {
  const run = queue.then(async () => {
    const wait = lastRequestAt + MIN_INTERVAL_MS - Date.now();
    if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
    lastRequestAt = Date.now();
    return fn();
  });
  queue = run.catch(() => {}); // one failed lookup must not block the next one
  return run;
}

async function searchNominatim(address) {
  const params = new URLSearchParams({
    q: address,
    format: 'jsonv2',
    limit: '1',
    countrycodes: 'us',
    viewbox: CHAMPAIGN_COUNTY_VIEWBOX,
    bounded: '1',
  });
  let res;
  try {
    res = await fetch(`${NOMINATIM_URL}?${params}`, {
      headers: { 'User-Agent': config.nominatimUserAgent, 'Accept-Language': 'en' },
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    res = null;
  }
  if (!res?.ok) {
    throw new HttpError(
      503,
      'GEOCODER_UNAVAILABLE',
      'Address lookup is not responding right now. Please try again in a minute.',
    );
  }
  const results = await res.json();
  if (!Array.isArray(results) || results.length === 0) return null;
  return { lat: Number(results[0].lat), lng: Number(results[0].lon) };
}

/**
 * Address -> { lat, lng } inside Champaign County (cached, ≤ 1 request/sec).
 * Throws 400 ADDRESS_NOT_FOUND with details[0].path = field so forms can show it inline.
 */
export async function geocode(address, field = 'address') {
  const key = normalize(address);
  if (cache.has(key)) return cache.get(key);

  const point = await throttled(() => searchNominatim(address));
  if (!point) {
    const message =
      "We couldn't find that address in Champaign County. Check the street name and number.";
    throw new HttpError(400, 'ADDRESS_NOT_FOUND', message, [{ path: field, message }]);
  }
  if (cache.size >= MAX_CACHE_SIZE) cache.delete(cache.keys().next().value);
  cache.set(key, point);
  return point;
}