import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, ChefHat, CircleCheck, Info, CreditCard, MessageCircle, Package, Phone, Receipt, RefreshCw, ThumbsUp } from 'lucide-react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import CakeSpecs from '../components/CakeSpecs';
import { waLink } from '../components/Layout';
import { useStore } from '../context/StoreContext';
import { DEMO, fetchOrder, payOrder, orderMediaUrl } from '../lib/api';
import './orderReferences.css';
import { kgLabel, money } from '../lib/pricing';

const STEPS = {
  placed: { label: 'Order placed', icon: Receipt },
  accepted: { label: 'Accepted', icon: ThumbsUp },
  preparing: { label: 'Preparing', icon: ChefHat },
  ready: { label: 'Ready for delivery', pickup: 'Ready for pickup', icon: Package },
  delivered: { label: 'Delivered', pickup: 'Picked up', icon: CircleCheck },
};
const FLOW = ['placed', 'accepted', 'preparing', 'ready', 'delivered'];

const stepLabel = (order, s) => (order.fulfilment === 'pickup' && STEPS[s].pickup) || STEPS[s].label;

// One line at the top saying where the order is now.
function headline(order, shop) {
  const pickup = order.fulfilment === 'pickup';
  switch (order.status) {
    case 'placed':
      return `Waiting for ${shop} to accept your order`;
    case 'accepted':
      return 'Accepted. We will start on your cake soon.';
    case 'preparing':
      return 'Your cake is being prepared';
    case 'ready':
      return pickup ? 'Ready. Come and pick it up!' : 'Ready, and on its way to you soon';
    case 'delivered':
      return pickup ? 'Picked up. Enjoy your celebration!' : 'Delivered. Enjoy your celebration!';
    default:
      return '';
  }
}

// 9876543210 -> +91 98765 43210; anything else is shown as it is.
const prettyPhone = (p) => {
  const d = String(p || '').replace(/\D/g, '').slice(-10);
  return d.length === 10 ? `+91 ${d.slice(0, 5)} ${d.slice(5)}` : p;
};

// Under "Order placed": the order is on its way to the customer's WhatsApp, or is already there.
function placedNote(order, phone) {
  if (order.whatsapp === 'waiting') return `We are sending the order details to ${prettyPhone(phone)} on WhatsApp. Keep this page to check the status.`;
  if (['sent', 'delivered', 'read'].includes(order.whatsapp)) return `The order details are on your WhatsApp, ${prettyPhone(phone)}. Keep this page to check the status.`;
  return `We will call you on ${prettyPhone(phone)} if we need anything. Keep this page to check the status.`;
}

const when = (d) => new Date(d).toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

export default function OrderStatus() {
  const { orderNo } = useParams();
  const [params] = useSearchParams();
  const location = useLocation();
  const { store } = useStore();
  const phone = params.get('phone') || '';
  const [order, setOrder] = useState(location.state?.order || null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const fresh = Boolean(location.state?.fresh);
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState('');

  async function pay() {
    setPaying(true);
    setPayError('');
    try {
      const { url } = await payOrder(orderNo, phone);
      if (!url) throw new Error('The payment page could not be opened. Please try again.');
      window.location.assign(url);
    } catch (err) {
      setPayError(err.message);
      setPaying(false);
    }
  }

  const load = useCallback(() => {
    if (!phone) return;
    setBusy(true);
    fetchOrder(orderNo, phone)
      .then((o) => {
        setOrder(o);
        setError('');
      })
      .catch((err) => setError(err.message))
      .finally(() => setBusy(false));
  }, [orderNo, phone]);

  useEffect(() => {
    load();
    // Demo orders move on by themselves every few seconds; live ones when the bakery updates them.
    const timer = setInterval(load, (DEMO ? 5 : 30) * 1000);
    // Just ordered: look once more soon, when the WhatsApp message has gone out.
    const soon = fresh && !DEMO ? setTimeout(load, 8000) : 0;
    return () => {
      clearInterval(timer);
      clearTimeout(soon);
    };
  }, [load, fresh]);

  if (!order) {
    return (
      <main className="container page narrow" id="main">
        <div className="empty">
          <h1>Order {orderNo}</h1>
          <p className="muted">{error || (phone ? 'Loading your order…' : 'Open this order from My orders to see its status.')}</p>
          <Link to="/orders" className="btn btn-outline">
            My orders
          </Link>
        </div>
      </main>
    );
  }

  const flow = FLOW;
  const cancelled = order.status === 'cancelled';
  const at = flow.indexOf(order.status);
  const stepTime = (s) => order.statusHistory?.filter((h) => h.status === s).slice(-1)[0]?.at;
  const wa = store ? waLink(store) : null;

  return (
    <main className="container page narrow" id="main">
      <div className="page-title">
        <Link to="/orders" className="back" aria-label="My orders">
          <ArrowLeft size={20} />
        </Link>
        <h1>Order {order.orderNo}</h1>
        <button type="button" className="icon-btn" onClick={load} disabled={busy} aria-label="Refresh status" title="Refresh">
          <RefreshCw size={18} />
        </button>
      </div>

      {fresh && (
        <div className="success-box">
          <CircleCheck size={28} />
          <div>
            <strong>Order placed. Thank you, {order.customerName.split(' ')[0]}!</strong>
            <span>{placedNote(order, phone)}</span>
          </div>
        </div>
      )}

      <section className="panel">
        <p className="muted small">
          {order.fulfilment === 'delivery' ? 'Delivery' : 'Pickup'} on <strong>{when(order.dueAt)}</strong>
          {order.address ? ` · ${order.address}` : ''}
        </p>
        {cancelled ? (
          <p className="warn">This order was cancelled. Please call us if this is unexpected.</p>
        ) : (
          <>
          <p className={`track-now track-now-${order.status}`}>{headline(order, store?.name || 'the bakery')}</p>
          <ol className="track">
            {flow.map((s, i) => {
              const { icon: I } = STEPS[s];
              const done = i <= at;
              const time = stepTime(s);
              return (
                <li key={s} className={`${done ? 'done' : ''} ${i === at ? 'now' : ''}`}>
                  <span className="track-dot">
                    <I size={16} />
                  </span>
                  <span>
                    <strong>{stepLabel(order, s)}</strong>
                    {time && done && <small>{when(time)}</small>}
                  </span>
                </li>
              );
            })}
          </ol>
          {DEMO && order.status !== 'delivered' && (
            <p className="demo-note">
              <Info size={15} /> Demo website: this order moves to the next step by itself. Once the website is connected to the CRM, the bakery moves it along from the Orders board.
            </p>
          )}
          </>
        )}
      </section>

      <section className="panel bill">
        <h2>Your order</h2>
        <ul className="plain-lines">
          {order.items.map((i, n) => (
            <li key={n}>
              <span>
                {i.quantity} × {i.name}
              </span>
              <span>{money(i.unitPrice * i.quantity)}</span>
              <CakeSpecs item={{ ...i, weight: i.weightKg ? kgLabel(i.weightKg) : '' }} />
            </li>
          ))}
        </ul>
        <dl>
          <div>
            <dt>Item total</dt>
            <dd>{money(order.subtotal)}</dd>
          </div>
          {order.discount > 0 && (
            <div className="saving">
              <dt>Discount</dt>
              <dd>− {money(order.discount)}</dd>
            </div>
          )}
          {order.fulfilment === 'delivery' && (
            <div>
              <dt>Delivery fee</dt>
              <dd>{order.deliveryCharge ? money(order.deliveryCharge) : <span className="free">FREE</span>}</dd>
            </div>
          )}
          <div className="to-pay">
            <dt>{order.paymentStatus === 'paid' ? 'Paid' : 'To pay'}</dt>
            <dd>{money(order.paymentStatus === 'paid' ? order.total : order.total - (order.amountPaid || 0))}</dd>
          </div>
        </dl>
        {order.canPayOnline && phone && (
          <div className="pay-now">
            <button type="button" className="btn btn-primary" onClick={pay} disabled={paying}>
              <CreditCard size={17} /> {paying ? 'Opening the payment page…' : `Pay ${money(order.total - (order.amountPaid || 0))} online`}
            </button>
            {payError && <p className="warn">{payError}</p>}
          </div>
        )}
      </section>

      {(order.remarks || order.customerAttachments?.length > 0) && <section className="panel customer-order-references">
        <h2>Your remarks & references</h2>
        {order.remarks && <p className="customer-order-remark">{order.remarks}</p>}
        <div className="customer-order-files">{(order.customerAttachments || []).map((file, index) => <div key={file.url.split('?')[0]}>
          {file.kind === 'image' ? <a href={orderMediaUrl(file.url)} target="_blank" rel="noreferrer"><img src={orderMediaUrl(file.url)} alt={`Your reference photo ${index + 1}`} loading="lazy" /></a> : <audio controls preload="metadata" src={orderMediaUrl(file.url)} aria-label={`Your voice remark ${index + 1}`} />}
          <small>{file.fileName || (file.kind === 'image' ? 'Reference photo' : 'Voice remark')}</small>
        </div>)}</div>
      </section>}

      {store && (store.phone || wa) && (
        <section className="panel help">
          <span>Questions about this order?</span>
          <div>
            {store.phone && (
              <a className="btn btn-outline" href={`tel:${store.phone.replace(/\s/g, '')}`}>
                <Phone size={16} /> Call
              </a>
            )}
            {wa && (
              <a className="btn btn-outline" href={`${wa.split('?')[0]}?text=${encodeURIComponent(`Hi, about my order ${order.orderNo}`)}`} target="_blank" rel="noreferrer">
                <MessageCircle size={16} /> WhatsApp
              </a>
            )}
          </div>
        </section>
      )}
    </main>
  );
}
