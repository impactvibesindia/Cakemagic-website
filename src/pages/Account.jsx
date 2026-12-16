import { useEffect, useState } from 'react';
import { ChevronRight, LogOut, MapPin, Pencil, Plus, Receipt, Trash2, UserRound } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';
import { fetchMyOrders, logOutEverywhere, updateMe } from '../lib/api';
import { money } from '../lib/pricing';

export const STATUS_TEXT = {
  placed: 'Placed',
  accepted: 'Accepted',
  preparing: 'Preparing',
  ready: 'Ready',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

export const statusText = (order) => {
  if (order.status === 'ready') return order.fulfilment === 'pickup' ? 'Ready for pickup' : 'Ready for delivery';
  if (order.status === 'delivered' && order.fulfilment === 'pickup') return 'Picked up';
  return STATUS_TEXT[order.status] || order.status;
};

const day = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

export function OrderCard({ order }) {
  const items = order.items.map((i) => `${i.quantity} × ${i.name}`).join(', ');
  return (
    <li className="order-card">
      <Link to={`/order/${order.orderNo}?phone=${encodeURIComponent(order.phone || '')}`}>
        <div className="order-card-top">
          <span className="order-card-icon">
            <Receipt size={18} />
          </span>
          <div>
            <strong>{order.orderNo}</strong>
            <small>
              {order.fulfilment === 'pickup' ? 'Pickup' : 'Delivery'} on {day(order.dueAt)}
            </small>
          </div>
          <span className={`status status-${order.status}`}>{statusText(order)}</span>
        </div>
        <p className="order-card-items">{items}</p>
        <div className="order-card-foot">
          <span>Ordered {day(order.createdAt)}</span>
          <strong>
            {money(order.total)} <ChevronRight size={16} />
          </strong>
        </div>
      </Link>
    </li>
  );
}

function OrdersTab() {
  const [orders, setOrders] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchMyOrders()
      .then(setOrders)
      .catch((err) => setError(err.message));
  }, []);

  if (error) return <p className="form-error">{error}</p>;
  if (!orders) return <p className="muted">Loading your orders…</p>;
  if (!orders.length) {
    return (
      <div className="empty small-empty">
        <h2>No orders yet</h2>
        <p className="muted">Orders you place while logged in show here.</p>
        <Link to="/" className="btn btn-primary">
          Browse the menu
        </Link>
      </div>
    );
  }
  return (
    <ul className="order-cards">
      {orders.map((o) => (
        <OrderCard key={o.orderNo} order={o} />
      ))}
    </ul>
  );
}

const LABELS = ['Home', 'Work', 'Other'];

function AddressForm({ initial, onCancel, onSave, busy }) {
  const [label, setLabel] = useState(initial?.label || 'Home');
  const [line, setLine] = useState(initial?.line || '');
  return (
    <form
      className="address-form"
      onSubmit={(e) => {
        e.preventDefault();
        onSave({ ...initial, label, line });
      }}
    >
      <div className="pill-row" role="radiogroup" aria-label="Address type">
        {LABELS.map((l) => (
          <button type="button" key={l} role="radio" aria-checked={label === l} className={`pill ${label === l ? 'on' : ''}`} onClick={() => setLabel(l)}>
            {l}
          </button>
        ))}
      </div>
      <textarea
        className="input"
        rows={3}
        value={line}
        onChange={(e) => setLine(e.target.value)}
        required
        minLength={10}
        maxLength={400}
        placeholder="House / flat no., street, area, landmark, city, PIN"
        autoComplete="street-address"
      />
      <div className="row-gap">
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? 'Saving…' : 'Save address'}
        </button>
        <button type="button" className="btn btn-outline" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}

function AddressesTab() {
  const { account, setAccount } = useAuth();
  const { toast } = useStore();
  const [editing, setEditing] = useState(null); // null, 'new' or an address
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const list = account.addresses || [];

  async function save(next) {
    setBusy(true);
    setError('');
    try {
      setAccount(await updateMe({ addresses: next }));
      setEditing(null);
      toast('Addresses updated');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="addresses">
      {list.length === 0 && editing !== 'new' && <p className="muted">No saved addresses yet. Add one to check out faster.</p>}
      <ul className="address-list">
        {list.map((a) =>
          editing?.id === a.id ? (
            <li key={a.id} className="address-card">
              <AddressForm initial={a} busy={busy} onCancel={() => setEditing(null)} onSave={(v) => save(list.map((x) => (x.id === a.id ? v : x)))} />
            </li>
          ) : (
            <li key={a.id} className="address-card">
              <MapPin size={18} />
              <div>
                <strong>{a.label}</strong>
                <p>{a.line}</p>
              </div>
              <div className="address-actions">
                <button type="button" className="icon-btn" onClick={() => setEditing(a)} aria-label={`Edit ${a.label} address`}>
                  <Pencil size={16} />
                </button>
                <button type="button" className="icon-btn" onClick={() => save(list.filter((x) => x.id !== a.id))} aria-label={`Delete ${a.label} address`} disabled={busy}>
                  <Trash2 size={16} />
                </button>
              </div>
            </li>
          )
        )}
        {editing === 'new' && (
          <li className="address-card">
            <AddressForm busy={busy} onCancel={() => setEditing(null)} onSave={(v) => save([...list, v])} />
          </li>
        )}
      </ul>
      {error && <p className="form-error">{error}</p>}
      {editing === null && list.length < 5 && (
        <button type="button" className="btn btn-outline" onClick={() => setEditing('new')}>
          <Plus size={16} /> Add address
        </button>
      )}
    </div>
  );
}

function ProfileTab() {
  const { account, setAccount, logout } = useAuth();
  const { toast } = useStore();
  const navigate = useNavigate();
  const [profile, setProfile] = useState({ name: account.name, email: account.email || '' });
  const [busy, setBusy] = useState('');
  const [error, setError] = useState({});

  async function saveProfile(e) {
    e.preventDefault();
    setBusy('profile');
    setError({});
    try {
      setAccount(await updateMe(profile));
      toast('Profile saved');
    } catch (err) {
      setError({ profile: err.message });
    } finally {
      setBusy('');
    }
  }

  async function everywhere() {
    try {
      await logOutEverywhere();
    } catch {
      /* logged out here anyway */
    }
    logout();
    navigate('/');
    toast('Logged out on all devices');
  }

  return (
    <div className="profile-forms">
      <form className="panel" onSubmit={saveProfile}>
        <h2>Profile</h2>
        <div className="grid-2">
          <label className="field">
            <span>Full name</span>
            <input className="input" value={profile.name} onChange={(e) => setProfile((p) => ({ ...p, name: e.target.value }))} required minLength={2} maxLength={120} autoComplete="name" />
          </label>
          <label className="field">
            <span>Mobile number</span>
            <input className="input" value={`+91 ${account.phone}`} disabled />
          </label>
          <label className="field field-wide">
            <span>
              Email <small>optional</small>
            </span>
            <input className="input" type="email" value={profile.email} onChange={(e) => setProfile((p) => ({ ...p, email: e.target.value }))} maxLength={160} autoComplete="email" />
          </label>
        </div>
        {error.profile && <p className="form-error">{error.profile}</p>}
        <button type="submit" className="btn btn-primary" disabled={busy === 'profile'}>
          {busy === 'profile' ? 'Saving…' : 'Save profile'}
        </button>
      </form>

      <section className="panel">
        <h2>Devices</h2>
        <p className="muted small">Lost your phone, or logged in on someone else's? Log out everywhere.</p>
        <button type="button" className="btn btn-outline" onClick={everywhere}>
          <LogOut size={16} /> Log out on all devices
        </button>
      </section>
    </div>
  );
}

const TABS = [
  { key: 'orders', label: 'Orders', icon: Receipt, Body: OrdersTab },
  { key: 'addresses', label: 'Addresses', icon: MapPin, Body: AddressesTab },
  { key: 'profile', label: 'Profile', icon: UserRound, Body: ProfileTab },
];

export default function Account() {
  const { account, openAuth, logout } = useAuth();
  const { toast } = useStore();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const tab = TABS.find((t) => t.key === params.get('tab')) || TABS[0];

  if (!account) {
    return (
      <main className="container page narrow" id="main">
        <div className="empty">
          <img src="/logo-badge.png" alt="" width="88" height="88" />
          <h1>Your Cake Magic account</h1>
          <p className="muted">Log in to see your orders, saved addresses and profile.</p>
          <div className="row-gap center">
            <button type="button" className="btn btn-primary" onClick={() => openAuth('login')}>
              Log in
            </button>
            <button type="button" className="btn btn-outline" onClick={() => openAuth('signup')}>
              Create account
            </button>
          </div>
        </div>
      </main>
    );
  }

  const Body = tab.Body;
  return (
    <main className="container page" id="main">
      <section className="account-head">
        <span className="avatar avatar-lg" aria-hidden="true">
          {account.name
            .trim()
            .split(/\s+/)
            .slice(0, 2)
            .map((w) => w[0]?.toUpperCase())
            .join('')}
        </span>
        <div>
          <h1>{account.name}</h1>
          <p className="muted">
            +91 {account.phone.slice(0, 5)} {account.phone.slice(5)}
            {account.email ? ` · ${account.email}` : ''}
          </p>
        </div>
        <button
          type="button"
          className="btn btn-outline account-logout"
          onClick={() => {
            logout();
            navigate('/');
            toast('Logged out');
          }}
        >
          <LogOut size={16} /> Log out
        </button>
      </section>

      <div className="account-body">
        <nav className="account-nav" aria-label="Account sections">
          {TABS.map((t) => (
            <button key={t.key} type="button" className={t.key === tab.key ? 'on' : ''} onClick={() => setParams({ tab: t.key }, { replace: true })}>
              <t.icon size={18} /> {t.label}
            </button>
          ))}
        </nav>
        <section className="account-panel">
          <h2 className="account-title">{tab.label}</h2>
          <Body />
        </section>
      </div>
    </main>
  );
}
