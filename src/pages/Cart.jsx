import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, BadgePercent, Bike, Check, CircleAlert, Info, MapPin, Pencil, Phone, Plus, Store as StoreIcon, X } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { EggMark, Photo, Stepper } from '../components/Bits';
import CakeSpecs from '../components/CakeSpecs';
import OtpLogin from '../components/OtpLogin';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';
import { DEMO, fetchMe, fetchQuote, placeOrder } from '../lib/api';
import { flavoursFor } from '../lib/cakeOptions';
import { cakeLists, lineItem, money, needsChoice, offerCondition, offerText } from '../lib/pricing';

const OCCASIONS = {
  birthday: 'Birthday',
  anniversary: 'Anniversary',
  wedding: 'Wedding',
  engagement: 'Engagement',
  'baby-shower': 'Baby shower',
  'kids-party': 'Kids party',
  corporate: 'Corporate',
  festival: 'Festival',
  other: 'Something else',
};

const pad = (n) => String(n).padStart(2, '0');
const isoDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const hourText = (h) => `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`;
const slotText = (slot) => {
  const h = Number(slot.slice(0, 2));
  return `${hourText(h)} – ${hourText(h + 2)}`;
};

function useDays(store) {
  return useMemo(() => {
    const out = [];
    const earliest = Date.now() + (store?.leadTimeHours || 0) * 3600 * 1000;
    for (let i = 0; i < 14; i += 1) {
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() + i);
      const date = isoDate(d);
      const slots = (store?.slots || []).map((slot) => {
        const at = new Date(`${date}T${slot}:00`);
        return { slot, ok: at.getTime() >= earliest };
      });
      if (!slots.some((s) => s.ok)) continue;
      out.push({
        date,
        top: i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : d.toLocaleDateString('en-IN', { weekday: 'short' }),
        bottom: d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
        slots,
      });
    }
    return out.slice(0, 10);
  }, [store]);
}

const savedDetails = () => {
  try {
    return JSON.parse(localStorage.getItem('cm_details')) || {};
  } catch {
    return {};
  }
};

function CouponBox() {
  const { coupon, setCoupon, offers, cart, fulfilment, totals } = useStore();
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function apply(raw) {
    const value = String(raw || code).trim().toUpperCase();
    if (!value) return;
    setBusy(true);
    setError('');
    try {
      const quote = await fetchQuote({ cart, couponCode: value, fulfilment });
      if (quote.coupon) {
        setCoupon(quote.coupon);
        setCode('');
      } else {
        setError(quote.couponError || 'That code is not valid.');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (coupon) {
    return (
      <div className="coupon-applied">
        <BadgePercent size={22} />
        <div>
          <strong>'{coupon.code}' applied</strong>
          <span>
            {totals.couponShort > 0
              ? `Add ${money(totals.couponShort)} more to use it`
              : totals.discount > 0
                ? `You save ${money(totals.discount)}`
                : coupon.kind === 'free-delivery'
                  ? 'Free delivery on this order'
                  : coupon.title}
          </span>
        </div>
        <button type="button" onClick={() => setCoupon(null)} aria-label="Remove coupon">
          <X size={18} />
        </button>
      </div>
    );
  }

  return (
    <div className="coupon-box">
      <div className="coupon-form">
        <BadgePercent size={20} />
        <input
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          onKeyDown={(e) => {
            // Enter applies the code instead of placing the order.
            if (e.key === 'Enter') {
              e.preventDefault();
              apply();
            }
          }}
          placeholder="Enter coupon code"
          maxLength={20}
          aria-label="Coupon code"
        />
        <button type="button" onClick={() => apply()} disabled={busy || !code.trim()}>
          {busy ? 'Checking…' : 'Apply'}
        </button>
      </div>
      {error && <p className="field-error">{error}</p>}
      {offers.length > 0 && (
        <ul className="coupon-list">
          {offers.map((o) => (
            <li key={o.code}>
              <div>
                <strong>{o.code}</strong>
                <span>
                  {offerText(o)}
                  {offerCondition(o) ? ` · ${offerCondition(o)}` : ''}
                </span>
              </div>
              <button type="button" onClick={() => apply(o.code)} disabled={busy}>
                Apply
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// A cake added before the shop asked for a flavour.
const noFlavour = (l) => Boolean(l.product.cake && !l.flavour && flavoursFor(l.product.cake, cakeLists()).length > 1);

export default function Cart() {
  const store = useStore();
  const { lines, totals, setQty, openSheet, fulfilment, setFulfilment, coupon, setCoupon, clearCart, rememberOrder } = store;
  const info = store.store;
  const { account, setAccount, logout } = useAuth();
  const navigate = useNavigate();
  const days = useDays(info);
  const [form, setForm] = useState(() => ({ name: '', phone: '', email: '', address: '', occasion: '', note: '', ...savedDetails(), date: '', slot: '' }));
  const saved = account?.addresses || [];
  const [addrId, setAddrId] = useState(() => saved[0]?.id || 'new');
  const [newAddr, setNewAddr] = useState({ label: 'Home', line: '' });
  const [saveNew, setSaveNew] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  // After logging in (or when addresses change) pick the first saved address.
  useEffect(() => {
    setAddrId((id) => (saved.some((a) => a.id === id) ? id : saved[0]?.id || 'new'));
  }, [account]); // eslint-disable-line react-hooks/exhaustive-deps

  const day = days.find((d) => d.date === form.date) || null;
  const needLogin = info?.accountsEnabled !== false;
  const locked = needLogin && !account;

  if (!lines.length) {
    return (
      <main className="container page narrow" id="main">
        <div className="empty">
          <h1>Your cart is empty</h1>
          <p className="muted">Add a cake or two from the menu.</p>
          <Link to="/" className="btn btn-primary">
            Browse the menu
          </Link>
        </div>
      </main>
    );
  }

  const short = Math.max(0, (info?.minOrder || 0) - totals.subtotal);
  const deliveryAddress = !account ? form.address : addrId === 'new' ? newAddr.line : saved.find((a) => a.id === addrId)?.line || '';

  async function submit(e) {
    e.preventDefault();
    const honeypot = e.currentTarget.elements.company?.value;
    setError('');
    if (locked) {
      setError('Log in with your mobile number first.');
      return;
    }
    if (fulfilment === 'delivery' && deliveryAddress.trim().length < 10) {
      setError('Add your full delivery address: house no., street, area and landmark.');
      return;
    }
    if (!form.date || !form.slot) {
      setError('Pick a date and a time slot.');
      return;
    }
    const phone = account ? account.phone : form.phone;
    setBusy(true);
    try {
      const order = await placeOrder({
        cart: store.cart,
        couponCode: coupon?.code,
        fulfilment,
        name: account ? account.name : form.name,
        phone,
        email: account ? account.email : form.email,
        address: fulfilment === 'delivery' ? deliveryAddress.trim() : '',
        saveAddress: Boolean(account && fulfilment === 'delivery' && addrId === 'new' && saveNew),
        addressLabel: newAddr.label,
        date: form.date,
        slot: form.slot,
        occasion: form.occasion || undefined,
        note: form.note,
        company: honeypot || undefined,
      });
      if (!account) {
        try {
          localStorage.setItem('cm_details', JSON.stringify({ name: form.name, phone: form.phone, email: form.email, address: form.address }));
        } catch {
          /* not remembered */
        }
      } else if (addrId === 'new' && saveNew) {
        fetchMe().then(setAccount).catch(() => {});
      }
      rememberOrder(order, phone);
      clearCart();
      navigate(`/order/${order.orderNo}?phone=${encodeURIComponent(phone)}`, { state: { order, fresh: true } });
    } catch (err) {
      if (/coupon/i.test(err.message)) setCoupon(null);
      if (err.status === 401) logout();
      setError(err.message);
      setBusy(false);
    }
  }

  const canOrder = info?.ordersOpen && !short;
  const both = info && info.deliveryEnabled && info.pickupEnabled;
  // Step numbers: 1 is logging in, when logins are on.
  const first = needLogin ? 2 : 1;

  const guestFields = (
    <div className="grid-2">
      <label className="field">
        <span>Name</span>
        <input className="input" value={form.name} onChange={set('name')} required minLength={2} maxLength={120} autoComplete="name" />
      </label>
      <label className="field">
        <span>Mobile number</span>
        <input className="input" type="tel" value={form.phone} onChange={set('phone')} required pattern="[0-9+\s\-]{10,16}" title="10-digit mobile number" autoComplete="tel" />
        {info?.orderOnWhatsapp && <small className="field-note">We send your order details to this number on WhatsApp.</small>}
      </label>
      <label className="field field-wide">
        <span>
          Email <small>optional</small>
        </span>
        <input className="input" type="email" value={form.email} onChange={set('email')} maxLength={160} autoComplete="email" />
      </label>
      {fulfilment === 'delivery' && (
        <label className="field field-wide">
          <span>Delivery address</span>
          <textarea
            className="input"
            rows={3}
            value={form.address}
            onChange={set('address')}
            required
            minLength={10}
            maxLength={400}
            placeholder="House / flat no., street, area, landmark, city, PIN"
            autoComplete="street-address"
          />
        </label>
      )}
    </div>
  );

  const addressPicker = (
    <>
      {saved.length > 0 && (
        <div className="addr-picker" role="radiogroup" aria-label="Delivery address">
          {saved.map((a) => (
            <button type="button" key={a.id} role="radio" aria-checked={addrId === a.id} className={`addr-option ${addrId === a.id ? 'on' : ''}`} onClick={() => setAddrId(a.id)}>
              <MapPin size={18} />
              <span>
                <strong>{a.label}</strong>
                <small>{a.line}</small>
              </span>
            </button>
          ))}
          <button type="button" role="radio" aria-checked={addrId === 'new'} className={`addr-option addr-add ${addrId === 'new' ? 'on' : ''}`} onClick={() => setAddrId('new')}>
            <Plus size={18} />
            <span>
              <strong>Add new address</strong>
            </span>
          </button>
        </div>
      )}
      {addrId === 'new' && (
        <div className="addr-new">
          <div className="pill-row" role="radiogroup" aria-label="Save as">
            {['Home', 'Work', 'Other'].map((l) => (
              <button type="button" key={l} role="radio" aria-checked={newAddr.label === l} className={`pill ${newAddr.label === l ? 'on' : ''}`} onClick={() => setNewAddr((a) => ({ ...a, label: l }))}>
                {l}
              </button>
            ))}
          </div>
          <textarea
            className="input"
            rows={3}
            value={newAddr.line}
            onChange={(e) => setNewAddr((a) => ({ ...a, line: e.target.value }))}
            maxLength={400}
            placeholder="House / flat no., street, area, landmark, city, PIN"
            autoComplete="street-address"
            aria-label="Delivery address"
          />
          {saved.length < 5 && (
            <label className="check">
              <input type="checkbox" checked={saveNew} onChange={(e) => setSaveNew(e.target.checked)} /> Save this address for next time
            </label>
          )}
        </div>
      )}
    </>
  );

  return (
    <main className="container page" id="main">
      <div className="page-title">
        <Link to="/" className="back" aria-label="Back to menu">
          <ArrowLeft size={20} />
        </Link>
        <h1>Checkout</h1>
      </div>

      <form className="checkout" onSubmit={submit}>
        <div className="checkout-main">
          {needLogin && (
            <section className={`panel step ${account ? 'step-done' : ''}`}>
              <h2 className="step-head">
                <span className="step-no">{account ? <Check size={15} /> : 1}</span>
                {account ? 'Logged in' : 'Log in or sign up'}
              </h2>
              {account ? (
                <div className="step-summary">
                  <span>
                    <strong>{account.name}</strong>
                    <small>+91 {account.phone.slice(0, 5)} {account.phone.slice(5)}</small>
                  </span>
                  <button type="button" className="link" onClick={logout}>
                    Change
                  </button>
                </div>
              ) : (
                <>
                  <p className="muted small step-lead">To place your order, verify your mobile number. It takes a few seconds.</p>
                  <OtpLogin autoFocus={false} />
                </>
              )}
            </section>
          )}

          <section className={`panel step ${locked ? 'step-locked' : ''}`}>
            <h2 className="step-head">
              <span className="step-no">{first}</span>
              {fulfilment === 'delivery' ? 'Delivery address' : 'Pickup from the shop'}
            </h2>
            {both && (
              <div className="toggle-2">
                <button type="button" className={fulfilment === 'delivery' ? 'on' : ''} onClick={() => setFulfilment('delivery')}>
                  <Bike size={18} /> Delivery
                </button>
                <button type="button" className={fulfilment === 'pickup' ? 'on' : ''} onClick={() => setFulfilment('pickup')}>
                  <StoreIcon size={18} /> Pickup
                </button>
              </div>
            )}
            {locked ? (
              <p className="muted small">Log in first, then add your {fulfilment === 'delivery' ? 'address' : 'pickup time'}.</p>
            ) : (
              <>
                {fulfilment === 'pickup' && info?.address && (
                  <p className="pickup-from">
                    <MapPin size={16} /> {info.address}
                  </p>
                )}
                {!account ? guestFields : fulfilment === 'delivery' ? addressPicker : null}
                {account && (
                  <p className="muted small">
                    <Phone size={14} /> {info?.orderOnWhatsapp ? 'We send your order details on WhatsApp to' : 'We will call'} +91 {account.phone.slice(0, 5)} {account.phone.slice(5)}
                    {info?.orderOnWhatsapp ? '.' : ' about this order.'}
                  </p>
                )}
              </>
            )}
          </section>

          <section className={`panel step ${locked ? 'step-locked' : ''}`}>
            <h2 className="step-head">
              <span className="step-no">{first + 1}</span>
              {fulfilment === 'delivery' ? 'Delivery' : 'Pickup'} date and time
            </h2>
            {!locked && (
              <>
                <div className="h-scroll days">
                  {days.map((d) => (
                    <button
                      type="button"
                      key={d.date}
                      className={`day ${form.date === d.date ? 'on' : ''}`}
                      onClick={() => setForm((f) => ({ ...f, date: d.date, slot: d.slots.find((x) => x.slot === f.slot && x.ok) ? f.slot : '' }))}
                    >
                      <strong>{d.top}</strong>
                      <span>{d.bottom}</span>
                    </button>
                  ))}
                </div>
                {day ? (
                  <div className="slots">
                    {day.slots.map((x) => (
                      <button type="button" key={x.slot} disabled={!x.ok} className={`slot ${form.slot === x.slot ? 'on' : ''}`} onClick={() => setForm((f) => ({ ...f, slot: x.slot }))}>
                        {slotText(x.slot)}
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="muted small">Pick a day to see time slots.{info?.leadTimeHours ? ` We need ${info.leadTimeHours} hours to bake.` : ''}</p>
                )}
              </>
            )}
          </section>

          {!locked && (
            <section className="panel">
              <h2>
                Anything else? <small>optional</small>
              </h2>
              <div className="grid-2">
                <div className="field field-wide">
                  <span>Occasion</span>
                  <div className="pill-row" role="radiogroup" aria-label="Occasion">
                    {Object.entries(OCCASIONS).map(([k, label]) => (
                      <button
                        type="button"
                        key={k}
                        role="radio"
                        aria-checked={form.occasion === k}
                        className={`pill ${form.occasion === k ? 'on' : ''}`}
                        onClick={() => setForm((f) => ({ ...f, occasion: f.occasion === k ? '' : k }))}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
                <label className="field field-wide">
                  <span>Note for the bakery</span>
                  <textarea className="input" rows={2} value={form.note} onChange={set('note')} maxLength={500} placeholder="Less sugar, candles, call before delivery…" />
                </label>
              </div>
            </section>
          )}
          <input type="text" name="company" tabIndex={-1} autoComplete="off" className="hp" aria-hidden="true" />
        </div>

        <aside className="checkout-side">
          <section className="panel">
            <h2>{info?.name || 'Your order'}</h2>
            <ul className="cart-lines">
              {lines.map((l) => (
                <li key={l.key}>
                  <Photo src={l.product.imageUrl} className="cart-photo" size={20} />
                  <div className="cart-line-info">
                    <div className="dish-marks">
                      <EggMark product={{ ...l.product, egglessOnly: l.eggless || l.product.egglessOnly }} />
                      <strong>{l.product.name}</strong>
                    </div>
                    <small className="muted">{money(l.price)} each</small>
                    {needsChoice(l.product) && (
                      <button type="button" className="line-edit" onClick={() => openSheet(l.product, l)}>
                        <Pencil size={13} /> Edit
                      </button>
                    )}
                  </div>
                  <div className="cart-line-end">
                    <Stepper size="sm" value={l.quantity} onMinus={() => setQty(l.key, l.quantity - 1)} onPlus={() => setQty(l.key, l.quantity + 1)} />
                    <strong>{money(l.price * l.quantity)}</strong>
                  </div>
                  <CakeSpecs item={lineItem(l)} />
                  {noFlavour(l) && (
                    <button type="button" className="line-missing" onClick={() => openSheet(l.product, l)}>
                      <CircleAlert size={15} /> You have not picked a flavour. Choose one
                    </button>
                  )}
                </li>
              ))}
            </ul>
            <Link to="/" className="add-more">
              + Add more items
            </Link>
          </section>

          <section className="panel">
            <h2>Offers</h2>
            <CouponBox />
          </section>

          <section className="panel bill">
            <h2>Bill details</h2>
            <dl>
              <div>
                <dt>Item total</dt>
                <dd>{money(totals.subtotal)}</dd>
              </div>
              {totals.discount > 0 && (
                <div className="saving">
                  <dt>Coupon discount ({coupon.code})</dt>
                  <dd>− {money(totals.discount)}</dd>
                </div>
              )}
              {fulfilment === 'delivery' && (
                <div>
                  <dt>Delivery fee</dt>
                  <dd>{totals.delivery ? money(totals.delivery) : <span className="free">FREE</span>}</dd>
                </div>
              )}
              <div className="to-pay">
                <dt>To pay</dt>
                <dd>{money(totals.total)}</dd>
              </div>
            </dl>
            {info?.freeDeliveryAbove > 0 && fulfilment === 'delivery' && totals.delivery > 0 && (
              <p className="hint">Add {money(info.freeDeliveryAbove - totals.subtotal)} more for free delivery</p>
            )}
          </section>

          {short > 0 && (
            <p className="warn">
              <CircleAlert size={16} /> Minimum order is {money(info.minOrder)}. Add {money(short)} more.
            </p>
          )}
          {!info?.ordersOpen && (
            <p className="warn">
              <CircleAlert size={16} /> {info?.closedMessage || 'We are not taking online orders right now.'}
            </p>
          )}
          {error && (
            <p className="warn" role="alert">
              <CircleAlert size={16} /> {error}
            </p>
          )}

          {DEMO && (
            <p className="demo-note">
              <Info size={15} /> Demo website: this order stays in this browser and is not sent to the bakery.
            </p>
          )}

          <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={busy || !canOrder || locked}>
            {busy ? 'Placing your order…' : locked ? 'Log in to place your order' : `Place order · ${money(totals.total)}`}
          </button>
          <p className="muted small center">Pay on {fulfilment === 'delivery' ? 'delivery' : 'pickup'} by cash or UPI.</p>
        </aside>
      </form>
    </main>
  );
}
