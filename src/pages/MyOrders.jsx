import { useEffect, useState } from 'react';
import { ChevronRight, Receipt } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';
import { fetchMyOrders } from '../lib/api';
import { OrderCard } from './Account';
import { money } from '../lib/pricing';

export default function MyOrders() {
  const { orders, store } = useStore();
  const { account, openAuth } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ orderNo: '', phone: '' });
  const [mine, setMine] = useState(null);

  useEffect(() => {
    if (!account) return setMine(null);
    fetchMyOrders()
      .then(setMine)
      .catch(() => setMine([]));
    return undefined;
  }, [account]);

  // Orders placed on this device but not linked to the account (placed as a guest).
  const local = mine ? orders.filter((o) => !mine.some((m) => m.orderNo === o.orderNo)) : orders;

  return (
    <main className="container page narrow" id="main">
      <div className="page-title">
        <h1>My orders</h1>
      </div>

      {account && (
        <>
          {mine === null ? (
            <p className="muted">Loading your orders…</p>
          ) : mine.length ? (
            <ul className="order-cards">
              {mine.map((o) => (
                <OrderCard key={o.orderNo} order={o} />
              ))}
            </ul>
          ) : (
            <p className="muted">You have not ordered while logged in yet.</p>
          )}
          {local.length > 0 && <h2 className="sub-title">Placed on this device</h2>}
        </>
      )}

      {!account && store?.accountsEnabled !== false && (
        <div className="login-nudge">
          <span>Log in to see every order you have placed, on any device.</span>
          <button type="button" className="btn btn-primary" onClick={() => openAuth('login')}>
            Log in
          </button>
        </div>
      )}

      {local.length > 0 ? (
        <ul className="order-list">
          {local.map((o) => (
            <li key={o.orderNo}>
              <Link to={`/order/${o.orderNo}?phone=${encodeURIComponent(o.phone)}`}>
                <Receipt size={20} />
                <span>
                  <strong>{o.orderNo}</strong>
                  <small>
                    {o.dueAt ? `For ${new Date(o.dueAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}` : ''}
                    {o.total != null ? ` · ${money(o.total)}` : ''}
                  </small>
                </span>
                <ChevronRight size={18} />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        !account && <p className="muted">Orders you place on this device show here.</p>
      )}

      <section className="panel">
        <h2>Track an order</h2>
        <form
          className="grid-2"
          onSubmit={(e) => {
            e.preventDefault();
            navigate(`/order/${form.orderNo.trim().toUpperCase()}?phone=${encodeURIComponent(form.phone.trim())}`);
          }}
        >
          <label className="field">
            <span>Order number</span>
            <input className="input" value={form.orderNo} onChange={(e) => setForm((f) => ({ ...f, orderNo: e.target.value }))} placeholder="CM-1001" required />
          </label>
          <label className="field">
            <span>Mobile number used</span>
            <input className="input" type="tel" value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} required />
          </label>
          <div className="field-wide">
            <button type="submit" className="btn btn-primary">
              Track order
            </button>
          </div>
        </form>
      </section>
    </main>
  );
}
