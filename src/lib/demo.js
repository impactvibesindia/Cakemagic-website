// Demo mode: answers the website's requests inside the browser, the same way the CRM's
// public API does (Sales-CRM/server/src/routes/public.js and account.js), so the site can be
// shown before the CRM is connected. Logins and orders are kept in this browser only and
// never reach the bakery. Set VITE_USE_CRM=true to use the real CRM instead.
import { cakeInfo, cakePrice, checkChoices, extraPerKg, kgLabel, readOptions, shopOptions, sizeAt, weightAllowed } from './cakeOptions';
import { CATEGORIES, OFFERS, PRODUCTS as MENU, STORE } from './demoData';

const CODE_TTL_SECONDS = 5 * 60;
const RESEND_AFTER_SECONDS = 30;
const MAX_TRIES = 5;

// How long after it is placed a demo order reaches each step (seconds). With the CRM,
// the bakery moves orders along from its Orders board instead.
const DEMO_STEPS = [
  ['accepted', 15],
  ['preparing', 45],
  ['ready', 90],
  ['delivered', 150],
];

const KEYS = { accounts: 'cm_demo_accounts', orders: 'cm_demo_orders', counter: 'cm_demo_counter', otp: 'cm_demo_otp' };

const read = (key, fallback) => {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
};
const write = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage blocked: demo data lasts for this visit only */
  }
};

function fail(status, message) {
  const error = new Error(message);
  error.status = status;
  throw error;
}

const round = (n) => Math.round((Number(n) || 0) * 100) / 100;
const text = (v) => (v === undefined || v === null ? '' : String(v).trim());
const phoneKey = (phone) => {
  const digits = String(phone || '').replace(/\D/g, '');
  return digits.length >= 6 ? digits.slice(-10) : '';
};
const randomId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
const money = (n) => `${STORE.currency}${round(n).toLocaleString('en-IN')}`;

const OPTIONS = readOptions();
const LISTS = shopOptions(OPTIONS);
const PRODUCTS = MENU.map((p) => ({ ...p, cake: cakeInfo(p, OPTIONS) }));
const productById = new Map(PRODUCTS.map((p) => [p.id, p]));

export const demoStore = () => ({ store: { ...STORE, cakeOptions: LISTS }, categories: CATEGORIES, products: PRODUCTS, offers: OFFERS });

// ---------------------------------------------------------------------------
// Prices (same rules as Sales-CRM/server/src/lib/storefront.js)
// ---------------------------------------------------------------------------

function priceLine(product, { variantId, weightKg, eggless }) {
  if (eggless && !product.egglessAvailable) fail(400, `${product.name} is not made eggless.`);
  const extraPerUnit = eggless && !product.egglessOnly ? product.egglessExtra || 0 : 0;
  if (product.variants.length) {
    const variant = product.variants.find((v) => v.id === variantId) || (variantId ? null : product.variants[0]);
    if (!variant) fail(400, `That size of ${product.name} is no longer on the menu. Please add it again.`);
    const kg = variant.weightKg || 0;
    const extra = product.unit === 'kg' && kg ? extraPerUnit * kg : extraPerUnit;
    return { unitPrice: round(variant.price + extra), label: variant.label, weightKg: kg || undefined, variantId: variant.id };
  }
  if (product.unit === 'kg') {
    const kg = Number(weightKg);
    if (!product.weights.includes(kg)) fail(400, `Pick a size for ${product.name}.`);
    return { unitPrice: round((product.price + extraPerUnit) * kg), label: kgLabel(kg), weightKg: kg };
  }
  return { unitPrice: round(product.price + extraPerUnit), label: '' };
}

function readLine(product, item) {
  const eggless = Boolean(item.eggless) || product.egglessOnly;
  const { cake } = product;
  if (!cake) {
    const flavour = text(item.flavour).slice(0, 60);
    return { eggless, flavour: product.flavours.includes(flavour) ? flavour : undefined, ...priceLine(product, { variantId: item.variantId, weightKg: item.weightKg, eggless }) };
  }
  const choices = checkChoices(product, cake, LISTS, item, (message) => fail(400, message));
  if (cake.weights.length && item.weightKg) {
    if (eggless && !product.egglessAvailable) fail(400, `${product.name} is not made eggless.`);
    const kg = Number(item.weightKg);
    if (!weightAllowed(cake, kg)) fail(400, `${product.name} is not made in that weight. Please pick another weight.`);
    return { eggless, ...choices, unitPrice: cakePrice(cake, LISTS, { ...choices, weightKg: kg, eggless }), label: sizeAt(cake, kg)?.label || kgLabel(kg), weightKg: kg };
  }
  const priced = priceLine(product, { variantId: item.variantId, weightKg: item.weightKg, eggless });
  return { eggless, ...choices, ...priced, unitPrice: round(priced.unitPrice + extraPerKg(cake, LISTS, choices) * (priced.weightKg || 1)) };
}

function lineName(productName, label, weightKg) {
  if (!label) return productName;
  if (weightKg && /^\s*[\d.,½]+\s*(g|gm|gms|grams?|kg|kgs?)\s*$/i.test(label)) return productName;
  return `${productName} · ${label}`;
}

function applyOffer(offer, subtotal) {
  if (!offer) fail(400, 'That coupon is not valid right now.');
  if (subtotal < (offer.minOrder || 0)) fail(400, `Add items worth ${money(offer.minOrder - subtotal)} more to use ${offer.code}.`);
  if (offer.kind === 'free-delivery') return { discount: 0, freeDelivery: true };
  let discount = offer.kind === 'percent' ? (subtotal * offer.value) / 100 : offer.value;
  if (offer.maxDiscount) discount = Math.min(discount, offer.maxDiscount);
  return { discount: round(Math.min(discount, subtotal)), freeDelivery: false };
}

function deliveryCharge(subtotal, fulfilment, freeDelivery) {
  if (fulfilment !== 'delivery' || freeDelivery) return 0;
  if (STORE.freeDeliveryAbove && subtotal >= STORE.freeDeliveryAbove) return 0;
  return STORE.deliveryFee || 0;
}

function buildQuote(body, { strict = false } = {}) {
  const items = Array.isArray(body.items) ? body.items : [];
  if (!items.length) fail(400, 'Your cart is empty.');
  if (items.length > 30) fail(400, 'An online order can have at most 30 lines. Please call us for bigger orders.');

  const lines = items.map((item) => {
    const product = productById.get(String(item?.productId || ''));
    if (!product) fail(400, 'Something in your cart is no longer on the menu. Please remove it and try again.');
    const quantity = Math.floor(Number(item.quantity) || 0);
    if (quantity < 1 || quantity > 50) fail(400, `Quantity of ${product.name} must be 1 to 50.`);
    return { product, quantity, message: text(item.message).slice(0, 60) || undefined, ...readLine(product, item) };
  });

  const subtotal = round(lines.reduce((sum, l) => sum + l.unitPrice * l.quantity, 0));
  const fulfilment = body.fulfilment === 'pickup' ? 'pickup' : 'delivery';
  let offer = null;
  let discount = 0;
  let freeDelivery = false;
  let couponError = null;
  const code = text(body.couponCode).toUpperCase();
  if (code) {
    try {
      ({ discount, freeDelivery } = applyOffer(OFFERS.find((o) => o.code === code), subtotal));
      offer = OFFERS.find((o) => o.code === code);
    } catch (err) {
      if (strict) throw err;
      couponError = err.message;
    }
  }
  const charge = deliveryCharge(subtotal, fulfilment, freeDelivery);
  return { lines, fulfilment, offer, couponError, subtotal, discount, deliveryCharge: charge, total: round(Math.max(0, subtotal - discount) + charge) };
}

const quoteView = (q) => ({
  lines: q.lines.map((l) => ({ productId: l.product.id, variantId: l.variantId || null, name: l.product.name, label: l.label, quantity: l.quantity, unitPrice: l.unitPrice })),
  subtotal: q.subtotal,
  discount: q.discount,
  deliveryCharge: q.deliveryCharge,
  total: q.total,
  coupon: q.offer,
  couponError: q.couponError,
  minOrderShort: Math.max(0, (STORE.minOrder || 0) - q.subtotal),
});

function dueAtFrom(body) {
  const date = String(body.date || '');
  const slot = String(body.slot || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) fail(400, 'Pick a date for your order.');
  if (!STORE.slots.includes(slot)) fail(400, 'Pick a time slot.');
  const dueAt = new Date(`${date}T${slot}:00`);
  if (Number.isNaN(dueAt.getTime())) fail(400, 'Pick a date for your order.');
  if (dueAt.getTime() < Date.now() + (STORE.leadTimeHours || 0) * 3600 * 1000) {
    fail(400, `We need at least ${STORE.leadTimeHours} hours to bake your order. Please pick a later slot.`);
  }
  if (dueAt.getTime() > Date.now() + 60 * 24 * 3600 * 1000) fail(400, 'Orders can be placed up to 60 days ahead.');
  return dueAt;
}

// ---------------------------------------------------------------------------
// Accounts (mobile number + one-time code)
// ---------------------------------------------------------------------------

const accounts = () => read(KEYS.accounts, []);
const saveAccount = (account) => write(KEYS.accounts, [account, ...accounts().filter((a) => a.id !== account.id)]);

const accountView = (a) => ({ id: a.id, name: a.name, phone: a.phone, email: a.email || '', addresses: a.addresses || [], createdAt: a.createdAt });
const session = (a) => ({ token: `demo.${a.id}.${a.tokenVersion || 0}`, account: accountView(a) });

function accountFrom(token) {
  const [kind, id, version] = String(token || '').split('.');
  if (kind !== 'demo') return null;
  const account = accounts().find((a) => a.id === id);
  if (!account || !account.active || String(account.tokenVersion || 0) !== version) return null;
  return account;
}

function requireAccount(token) {
  const account = accountFrom(token);
  if (!account) fail(401, 'Please log in again.');
  return account;
}

function mobile(value) {
  let digits = String(value || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
  if (!/^[6-9]\d{9}$/.test(digits)) fail(400, 'Enter a valid 10-digit mobile number.');
  return digits;
}

function email(value) {
  const mail = text(value).toLowerCase().slice(0, 160);
  if (mail && !/^\S+@\S+\.\S+$/.test(mail)) fail(400, 'That email address does not look right.');
  return mail;
}

function sendOtp(body) {
  const phone = mobile(body.phone);
  const codes = read(KEYS.otp, {});
  const since = codes[phone] ? (Date.now() - codes[phone].sentAt) / 1000 : Infinity;
  if (since < RESEND_AFTER_SECONDS) fail(429, `Please wait ${Math.ceil(RESEND_AFTER_SECONDS - since)} seconds before asking for a new code.`);
  const code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1000000).padStart(6, '0');
  codes[phone] = { code, sentAt: Date.now(), expiresAt: Date.now() + CODE_TTL_SECONDS * 1000, attempts: 0 };
  write(KEYS.otp, codes);
  return {
    sent: true,
    phone,
    expiresIn: CODE_TTL_SECONDS,
    resendIn: RESEND_AFTER_SECONDS,
    isNew: !accounts().some((a) => a.phone === phone),
    // No SMS in demo mode: the code is shown on screen.
    testCode: code,
    demo: true,
  };
}

function verifyOtp(body) {
  const phone = mobile(body.phone);
  const code = String(body.code || '').replace(/\D/g, '');
  if (code.length !== 6) fail(400, 'Enter the 6-digit code.');
  const codes = read(KEYS.otp, {});
  const otp = codes[phone];
  if (!otp || otp.expiresAt < Date.now()) fail(400, 'This code has expired. Please ask for a new one.');
  if (otp.code !== code) {
    otp.attempts += 1;
    const left = MAX_TRIES - otp.attempts;
    if (left <= 0) delete codes[phone];
    write(KEYS.otp, codes);
    fail(400, left > 0 ? `That code is not right. ${left} ${left === 1 ? 'try' : 'tries'} left.` : 'Too many wrong codes. Please ask for a new one.');
  }
  delete codes[phone];
  write(KEYS.otp, codes);

  const account = accounts().find((a) => a.phone === phone);
  if (account) {
    if (!account.active) fail(403, 'This account is blocked. Please call the bakery.');
    saveAccount({ ...account, lastLoginAt: new Date().toISOString() });
    return session(account);
  }
  return { isNew: true, phone, signupToken: btoa(JSON.stringify({ phone, exp: Date.now() + 15 * 60 * 1000 })) };
}

function register(body) {
  let proof = null;
  try {
    proof = JSON.parse(atob(String(body.signupToken || '')));
  } catch {
    /* not a signup token */
  }
  if (!proof?.phone || proof.exp < Date.now()) fail(400, 'Your code has expired. Please log in again.');
  const name = text(body.name).slice(0, 120);
  if (name.length < 2) fail(400, 'Please enter your name.');
  const mail = email(body.email);

  const existing = accounts().find((a) => a.phone === proof.phone);
  if (existing) return session(existing);
  const now = new Date().toISOString();
  const account = { id: randomId(), name, phone: proof.phone, email: mail, addresses: [], tokenVersion: 0, active: true, createdAt: now, lastLoginAt: now };
  saveAccount(account);
  return session(account);
}

function updateMe(token, body) {
  const account = { ...requireAccount(token) };
  if (body.name !== undefined) {
    const name = text(body.name).slice(0, 120);
    if (name.length < 2) fail(400, 'Please enter your name.');
    account.name = name;
  }
  if (body.email !== undefined) account.email = email(body.email);
  if (body.addresses !== undefined) {
    if (!Array.isArray(body.addresses)) fail(400, 'Addresses are not valid.');
    if (body.addresses.length > 5) fail(400, 'You can save up to 5 addresses.');
    account.addresses = body.addresses.map((a) => {
      const line = text(a?.line).slice(0, 400);
      if (line.length < 10) fail(400, 'Please enter the full address, with area and landmark.');
      return { id: text(a?.id) || randomId(), label: text(a?.label).slice(0, 30) || 'Home', line };
    });
  }
  saveAccount(account);
  return { account: accountView(account) };
}

// ---------------------------------------------------------------------------
// Orders
// ---------------------------------------------------------------------------

const orders = () => read(KEYS.orders, []);

// Moves a demo order along by the clock, as the bakery would from the CRM.
function withProgress(order) {
  if (order.status === 'cancelled') return order;
  const placed = new Date(order.createdAt).getTime();
  const age = (Date.now() - placed) / 1000;
  let status = 'placed';
  const statusHistory = [{ status: 'placed', at: order.createdAt }];
  for (const [step, after] of DEMO_STEPS) {
    if (age < after) break;
    status = step;
    statusHistory.push({ status: step, at: new Date(placed + after * 1000).toISOString() });
  }
  return { ...order, status, statusHistory };
}

function publicOrder(order) {
  const { accountId, ...rest } = withProgress(order); // eslint-disable-line no-unused-vars
  return rest;
}

function placeOrder(token, body) {
  if (body.company) fail(400, 'Your order could not be placed.');
  if (!STORE.ordersOpen) fail(403, STORE.closedMessage || 'Online orders are closed right now.');
  const account = accountFrom(token);
  if (STORE.accountsEnabled && !account) fail(401, 'Please log in with your mobile number to place the order.');
  const name = text(body.name) || account?.name || '';
  const phone = account ? account.phone : text(body.phone);
  const mail = text(body.email).slice(0, 160);
  const address = text(body.address).slice(0, 400);
  if (name.length < 2) fail(400, 'Please enter your name.');
  if (phone.replace(/\D/g, '').length < 10) fail(400, 'Please enter a 10-digit mobile number.');
  if (mail && !/^\S+@\S+\.\S+$/.test(mail)) fail(400, 'That email address does not look right.');

  const quote = buildQuote(body, { strict: true });
  if (quote.fulfilment === 'delivery' && !STORE.deliveryEnabled) fail(400, 'Delivery is not available right now. Please choose pickup.');
  if (quote.fulfilment === 'pickup' && !STORE.pickupEnabled) fail(400, 'Pickup is not available right now. Please choose delivery.');
  if (quote.fulfilment === 'delivery' && address.length < 10) fail(400, 'Please enter the full delivery address.');
  if (STORE.minOrder && quote.subtotal < STORE.minOrder) fail(400, `The minimum online order is ${money(STORE.minOrder)}.`);
  const dueAt = dueAtFrom(body);

  const number = Math.max(1000, Number(read(KEYS.counter, 1000)) || 1000) + 1;
  write(KEYS.counter, number);
  const createdAt = new Date().toISOString();
  const order = {
    orderNo: `CM-${number}`,
    phone,
    status: 'placed',
    fulfilment: quote.fulfilment,
    dueAt: dueAt.toISOString(),
    createdAt,
    customerName: name,
    address: quote.fulfilment === 'delivery' ? address : '',
    items: quote.lines.map((l) => ({
      name: lineName(l.product.name, l.label, l.weightKg),
      quantity: l.quantity,
      unitPrice: l.unitPrice,
      flavour: l.flavour || '',
      weightKg: l.weightKg || null,
      eggless: l.eggless,
      cakeType: l.cakeType || '',
      cakeCategory: l.cakeCategory || '',
      shape: l.shape ? `${LISTS.shapes.find((s) => s.key === l.shape).name}${l.shapeNote ? ` (${l.shapeNote})` : ''}` : '',
      designNote: l.designNote || '',
      messageOnCake: l.message || '',
    })),
    subtotal: quote.subtotal,
    discount: quote.discount,
    deliveryCharge: quote.deliveryCharge,
    total: quote.total,
    amountPaid: 0,
    paymentStatus: 'unpaid',
    statusHistory: [{ status: 'placed', at: createdAt }],
    accountId: account?.id,
  };
  write(KEYS.orders, [order, ...orders()].slice(0, 100));

  // Remember a new delivery address on the account.
  if (account && quote.fulfilment === 'delivery' && body.saveAddress) {
    const addresses = account.addresses || [];
    const known = addresses.some((a) => a.line.trim().toLowerCase() === address.toLowerCase());
    if (!known && addresses.length < 5) {
      saveAccount({ ...account, addresses: [...addresses, { id: randomId(), label: text(body.addressLabel).slice(0, 30) || 'Home', line: address }] });
    }
  }
  return { order: publicOrder(order) };
}

function findOrder(orderNo, phone) {
  const key = phoneKey(phone);
  const no = String(orderNo || '').toUpperCase().slice(0, 20);
  const order = key ? orders().find((o) => o.orderNo === no) : null;
  if (!order || phoneKey(order.phone) !== key) fail(404, 'We could not find that order for this phone number.');
  return { order: publicOrder(order) };
}

// ---------------------------------------------------------------------------
// The "server"
// ---------------------------------------------------------------------------

function route(method, url, body, token) {
  const path = url.pathname;
  if (method === 'GET' && path === '/store') return demoStore();
  if (method === 'POST' && path === '/quote') return { quote: quoteView(buildQuote(body)) };
  if (method === 'POST' && path === '/orders') return placeOrder(token, body);
  const track = path.match(/^\/orders\/([^/]+)$/);
  if (method === 'GET' && track) return findOrder(decodeURIComponent(track[1]), url.searchParams.get('phone'));

  if (method === 'POST' && path === '/account/otp/send') return sendOtp(body);
  if (method === 'POST' && path === '/account/otp/verify') return verifyOtp(body);
  if (method === 'POST' && path === '/account/register') return register(body);
  if (method === 'GET' && path === '/account/me') return { account: accountView(requireAccount(token)) };
  if (method === 'PATCH' && path === '/account/me') return updateMe(token, body);
  if (method === 'POST' && path === '/account/logout-all') {
    const account = requireAccount(token);
    saveAccount({ ...account, tokenVersion: (account.tokenVersion || 0) + 1 });
    return { ok: true };
  }
  if (method === 'GET' && path === '/account/orders') {
    const account = requireAccount(token);
    return { orders: orders().filter((o) => o.accountId === account.id).slice(0, 50).map(publicOrder) };
  }
  fail(404, 'Not found.');
}

// Same contract as a fetch to /api/public<path>: resolves with the JSON body or rejects with
// an Error carrying .status. A short pause lets buttons show their busy state as they will live.
export function demoRequest(path, { method = 'GET', body, token } = {}) {
  const wait = method === 'GET' && path === '/store' ? 0 : 300;
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      try {
        // Copy, so the page never holds the demo's own objects.
        resolve(JSON.parse(JSON.stringify(route(method, new URL(path, 'http://demo.local'), body || {}, token))));
      } catch (err) {
        reject(err);
      }
    }, wait);
  });
}
