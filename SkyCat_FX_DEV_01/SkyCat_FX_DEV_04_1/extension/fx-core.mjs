// FX-01 DEV: reference rates only. Never change the original KRW price.
export const URL = 'https://api.frankfurter.dev/v2/rates?base=KRW&quotes=USD,JPY';
export const CACHE_KEY = 'skycat.dev.fx.v1';
const DAY = 86400000;
const CURRENCIES = ['USD', 'JPY'];
const dateKey = ms => new Date(ms + 9 * 3600000).toISOString().slice(0, 10);
function dayNumber(date) {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('INVALID_DATE');
  const ms = Date.parse(date + 'T00:00:00Z');
  if (!Number.isFinite(ms) || new Date(ms).toISOString().slice(0, 10) !== date) throw new Error('INVALID_DATE');
  return ms / DAY;
}
export function validateRates(rows, now = Date.now()) {
  if (!Array.isArray(rows) || rows.length !== 2) throw new Error('EXPECTED_TWO_RATE_ROWS');
  const rates = {};
  const today = dayNumber(dateKey(now));
  for (const row of rows) {
    if (!row || row.base !== 'KRW' || !CURRENCIES.includes(row.quote) || Object.hasOwn(rates, row.quote)) throw new Error('INVALID_OR_DUPLICATE_CURRENCY');
    if (typeof row.rate !== 'number' || !Number.isFinite(row.rate) || row.rate <= 0) throw new Error('INVALID_RATE');
    const age = today - dayNumber(row.date);
    if (age < 0 || age > 7) throw new Error('RATE_DATE_OUTSIDE_7_DAY_WINDOW');
    rates[row.quote] = { date: row.date, rate: row.rate };
  }
  if (!CURRENCIES.every(c => Object.hasOwn(rates, c))) throw new Error('MISSING_CURRENCY');
  return { source: 'Frankfurter v2', base: 'KRW', fetchedAt: new Date(now).toISOString(), rates };
}
function validCache(value, now) {
  try {
    if (value?.source !== 'Frankfurter v2' || value.base !== 'KRW') return null;
    const timestamp = Date.parse(value.fetchedAt);
    if (!Number.isFinite(timestamp) || timestamp > now) return null;
    validateRates(CURRENCIES.map(quote => ({ base: 'KRW', quote, ...value.rates[quote] })), now);
    return value;
  } catch { return null; }
}
export function convert(krw, snapshot) {
  if (!Number.isSafeInteger(krw) || krw < 0) throw new Error('INVALID_KRW_PRICE');
  if (!snapshot) return { KRW: krw, USD: null, JPY: null };
  const usd = krw * snapshot.rates.USD.rate;
  const jpy = krw * snapshot.rates.JPY.rate;
  if (!Number.isFinite(usd) || !Number.isFinite(jpy)) throw new Error('CONVERSION_OVERFLOW');
  return { KRW: krw, USD: usd.toFixed(2), JPY: Math.round(jpy) };
}
export function createFx({ fetchFn = fetch, storage, now = Date.now, sleep = ms => new Promise(r => setTimeout(r, ms)) }) {
  let inFlight;
  let lastForced = -Infinity;
  let lastFailure = -Infinity;
  async function load(force) {
    const old = validCache((await storage.get(CACHE_KEY))[CACHE_KEY], now());
    if (!force && old && now() - Date.parse(old.fetchedAt) < DAY) return { status: 'CACHE', snapshot: old };
    // Prevent fast repeated manual calls after a failed or successful request.
    if ((force && now() - lastForced < 60000) || now() - lastFailure < 60000) return { status: old ? 'CACHE_THROTTLED' : 'KRW_ONLY', snapshot: old, error: 'RETRY_COOLDOWN' };
    if (force) lastForced = now();
    let error;
    for (let attempt = 0; attempt < 3; attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 10000);
      try {
        const response = await fetchFn(URL, { method: 'GET', signal: controller.signal, cache: 'no-store', credentials: 'omit', redirect: 'error', headers: { Accept: 'application/json' } });
        if (!response.ok) {
          const e = new Error('HTTP_' + response.status);
          e.noRetry = response.status >= 400 && response.status < 500 && ![408, 429].includes(response.status);
          throw e;
        }
        const snapshot = validateRates(await response.json(), now());
        // Reject regression of either published date; keep the earlier verified cache.
        if (old && CURRENCIES.some(c => snapshot.rates[c].date < old.rates[c].date)) throw new Error('RATE_DATE_REGRESSION');
        await storage.set({ [CACHE_KEY]: snapshot });
        return { status: 'LIVE', snapshot };
      } catch (e) {
        error = e?.name === 'AbortError' ? 'TIMEOUT' : String(e?.message || e);
        if (e?.noRetry) break;
      } finally { clearTimeout(timer); }
      if (attempt < 2) await sleep(1000 * 2 ** attempt);
    }
    lastFailure = now();
    const fallback = validCache(old, now());
    return { status: fallback ? 'STALE_CACHE' : 'KRW_ONLY', snapshot: fallback, error };
  }
  return function getRates({ force = false } = {}) {
    if (inFlight) return inFlight;
    inFlight = load(force).finally(() => { inFlight = undefined; });
    return inFlight;
  };
}
