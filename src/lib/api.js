import { demoRequest, demoStore } from './demo';

// Everything the website shows and sells comes from the Cake Magic CRM's public API.
// Until the CRM is connected the site runs in demo mode: a sample menu, with logins and
// orders kept in the browser (see demo.js). Set VITE_USE_CRM=true to use the CRM.
export const DEMO = !/^(true|1|yes)$/i.test(String(import.meta.env.VITE_USE_CRM || '').trim());
const BASE = (import.meta.env.VITE_API_BASE || '').replace(/\/+$/, '');
export const orderMediaUrl = (path) => path?.startsWith('/api/public/order-media/') ? `${BASE}${path}` : '';

// Demo and live logins, orders and menus are stored apart in the browser.
export const storageKey = (name) => (DEMO ? `${name}_demo` : name);

// The demo menu is there at once; the live one has to be fetched.
export const instantStore = () => (DEMO ? demoStore() : null);

// Login token of a signed-in customer. Sent on every request so orders link to the account.
const TOKEN_KEY = storageKey('cm_token');
export const getToken = () => {
  try {
    return localStorage.getItem(TOKEN_KEY) || '';
  } catch {
    return '';
  }
};
export const setToken = (token) => {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* storage blocked: the login lasts for this visit only */
  }
};

// A visit that came from the WhatsApp bot carries a private code (?wa=…). It is kept for a week, so
// the bakery sees the visit and the order belong to the same enquiry.
const WA_KEY = storageKey('cm_wa');
const WEEK = 7 * 24 * 60 * 60 * 1000;
export function keepVisit(token) {
  if (!/^[\w-]{8,80}$/.test(token || '')) return;
  try {
    localStorage.setItem(WA_KEY, JSON.stringify({ token, at: Date.now(), told: [] }));
  } catch {
    /* storage blocked: the order is still matched by its phone number */
  }
}
const visit = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(WA_KEY) || 'null');
    return saved && Date.now() - saved.at < WEEK ? saved : null;
  } catch {
    return null;
  }
};
/** Tells the bakery once how far this visit got: open, cart or checkout. Never gets in the way. */
export function tellStep(step) {
  const saved = visit();
  if (!saved || DEMO || saved.told?.includes(step)) return;
  try {
    localStorage.setItem(WA_KEY, JSON.stringify({ ...saved, told: [...(saved.told || []), step] }));
  } catch {
    /* told again next time */
  }
  request(`/w/${encodeURIComponent(saved.token)}`, { method: 'POST', body: { step } }).catch(() => {});
}

async function request(path, { method = 'GET', body, timeoutMs = 20000 } = {}) {
  if (DEMO) return demoRequest(path, { method, body, token: getToken() });
  let res;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const headers = {};
  if (body !== undefined) Object.assign(headers, { 'Content-Type': 'application/json', 'X-Requested-With': 'CakeMagic' });
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  try {
    res = await fetch(`${BASE}/api/public${path}`, {
      method,
      signal: controller.signal,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new Error('We could not reach the bakery. Check your internet connection and try again.');
  } finally {
    clearTimeout(timer);
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const error = new Error(data?.error || `Something went wrong (${res.status}). Please try again.`);
    error.status = res.status;
    throw error;
  }
  // A web page instead of data: the address in VITE_API_BASE is not the CRM.
  if (!data || typeof data !== 'object') {
    const error = new Error("We could not read the bakery's reply. Please try again in a moment.");
    error.status = res.status;
    throw error;
  }
  return data;
}

export const fetchStore = () => request('/store', { timeoutMs: 12000 });

const cartBody = (cart) =>
  cart.map((l) => ({
    productId: l.productId,
    variantId: l.variantId || undefined,
    weightKg: l.weightKg || undefined,
    eggless: l.eggless,
    flavour: l.flavour || undefined,
    cakeType: l.cakeType || undefined,
    cakeCategory: l.cakeCategory || undefined,
    shape: l.shape || undefined,
    shapeNote: l.shapeNote || undefined,
    designNote: l.designNote || undefined,
    message: l.message || undefined,
    quantity: l.quantity,
  }));

export const fetchQuote = ({ cart, couponCode, fulfilment }) =>
  request('/quote', { method: 'POST', body: { items: cartBody(cart), couponCode, fulfilment } }).then((d) => d.quote);

export const placeOrder = ({ cart, couponCode, ...details }) =>
  request('/orders', { method: 'POST', body: { ...details, couponCode, wa: visit()?.token, items: cartBody(cart) } }).then((d) => d.order);

export const fetchOrder = (orderNo, phone) =>
  request(`/orders/${encodeURIComponent(orderNo)}?phone=${encodeURIComponent(phone)}`).then((d) => d.order);

/** The payment gateway's own page for what is still due on an order. */
export const payOrder = (orderNo, phone) => request(`/orders/${encodeURIComponent(orderNo)}/pay`, { method: 'POST', body: { phone } });

// Customer accounts: mobile number + one-time code (OTP)
export const sendOtp = (phone) => request('/account/otp/send', { method: 'POST', body: { phone } });
export const verifyOtp = (phone, code) => request('/account/otp/verify', { method: 'POST', body: { phone, code } });
export const register = (signupToken, name, email) => request('/account/register', { method: 'POST', body: { signupToken, name, email } });
export const fetchMe = () => request('/account/me').then((d) => d.account);
export const updateMe = (patch) => request('/account/me', { method: 'PATCH', body: patch }).then((d) => d.account);
export const logOutEverywhere = () => request('/account/logout-all', { method: 'POST', body: {} });
export const fetchMyOrders = () => request('/account/orders').then((d) => d.orders);
