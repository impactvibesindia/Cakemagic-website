import { ChevronRight, Clock, Mail, MapPin, MessageCircle, Phone, ShoppingBag } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';
import { money } from '../lib/pricing';

export function CartBar() {
  const { totals } = useStore();
  const { pathname } = useLocation();
  if (!totals.count || pathname.startsWith('/cart') || pathname.startsWith('/order/')) return null;
  return (
    <div className="cart-bar-wrap">
      <Link to="/cart" className="cart-bar">
        <span>
          <ShoppingBag size={18} />
          <strong>
            {totals.count} item{totals.count === 1 ? '' : 's'} added
          </strong>
          <small>{money(totals.subtotal)}</small>
        </span>
        <span>
          View cart <ChevronRight size={18} />
        </span>
      </Link>
    </div>
  );
}

// WhatsApp: the shop's own wa.me link if set, otherwise a chat with the bakery phone.
const waLink = (store) => {
  if (store.whatsappUrl) return store.whatsappUrl;
  const digits = (store.phone || '').replace(/\D/g, '');
  if (digits.length < 10) return null;
  const full = digits.length === 10 ? `${store.countryCode || '91'}${digits}` : digits;
  return `https://wa.me/${full}?text=${encodeURIComponent(`Hi ${store.name}, I have a question about a cake order.`)}`;
};

const mapLink = (store) => store.mapUrl || (store.address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${store.name} ${store.address}`)}` : null);

// Brand glyphs (lucide does not ship brand icons).
function InstagramIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4.2" />
      <circle cx="17.4" cy="6.6" r="0.9" fill="currentColor" stroke="none" />
    </svg>
  );
}
function FacebookIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M14.5 8.5V6.8c0-.8.5-1.3 1.3-1.3H17V2.5h-2.4C12 2.5 11 4.2 11 6.4v2.1H8.5v3H11V21.5h3.5V11.5H17l.5-3z" />
    </svg>
  );
}

export function Footer() {
  const { store } = useStore();
  const { account, openAuth } = useAuth();
  if (!store) return null;
  const wa = waLink(store);
  const map = mapLink(store);
  const socials = [
    wa && { href: wa, label: 'WhatsApp', icon: <MessageCircle size={18} /> },
    store.instagramUrl && { href: store.instagramUrl, label: 'Instagram', icon: <InstagramIcon /> },
    store.facebookUrl && { href: store.facebookUrl, label: 'Facebook', icon: <FacebookIcon /> },
  ].filter(Boolean);

  return (
    <footer className="footer">
      <div className="container footer-inner">
        <div className="footer-brand">
          <Link to="/" className="footer-logo" aria-label={`${store.name} home`}>
            <img src="/logo-badge.png" alt="" width="64" height="64" />
            <img src="/logo-wordmark.png" alt={store.name} width="140" height="32" />
          </Link>
          {store.tagline && <p className="footer-tagline">{store.tagline}</p>}
          <p className="muted small">Bespoke designer cakes &amp; desserts, baked fresh to order.</p>
          {socials.length > 0 && (
            <div className="footer-socials">
              {socials.map((s) => (
                <a key={s.label} href={s.href} target="_blank" rel="noreferrer" aria-label={s.label} title={s.label}>
                  {s.icon}
                </a>
              ))}
            </div>
          )}
        </div>

        <div>
          <h3 className="footer-head">Visit or call us</h3>
          <ul className="footer-list">
            {store.address && (
              <li>
                <MapPin size={16} />
                <span>
                  {store.address}
                  {map && (
                    <>
                      <br />
                      <a href={map} target="_blank" rel="noreferrer" className="footer-strong">
                        Get directions
                      </a>
                    </>
                  )}
                </span>
              </li>
            )}
            {store.phone && (
              <li>
                <Phone size={16} /> <a href={`tel:${store.phone.replace(/\s/g, '')}`}>{store.phone}</a>
              </li>
            )}
            {wa && (
              <li>
                <MessageCircle size={16} />{' '}
                <a href={wa} target="_blank" rel="noreferrer">
                  Chat on WhatsApp
                </a>
              </li>
            )}
            {store.email && (
              <li>
                <Mail size={16} /> <a href={`mailto:${store.email}`}>{store.email}</a>
              </li>
            )}
            {store.hours && (
              <li>
                <Clock size={16} /> {store.hours}
              </li>
            )}
          </ul>
        </div>

        <div>
          <h3 className="footer-head">Order online</h3>
          <ul className="footer-list footer-links">
            <li>
              <Link to="/">Menu</Link>
            </li>
            <li>
              <Link to="/cart">Cart</Link>
            </li>
            <li>
              <Link to="/orders">Track an order</Link>
            </li>
            {account ? (
              <li>
                <Link to="/account">My account</Link>
              </li>
            ) : (
              store.accountsEnabled !== false && (
                <>
                  <li>
                    <button type="button" className="link" onClick={() => openAuth('login')}>
                      Log in
                    </button>
                  </li>
                  <li>
                    <button type="button" className="link" onClick={() => openAuth('signup')}>
                      Create an account
                    </button>
                  </li>
                </>
              )
            )}
          </ul>
        </div>

        <p className="footer-copy">
          © {new Date().getFullYear()} {store.name}. Pay on delivery or at pickup.
        </p>
      </div>
    </footer>
  );
}

export { mapLink, waLink };
