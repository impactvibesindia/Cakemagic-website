import { useEffect, useRef } from 'react';
import { BadgePercent, Receipt, Search, ShoppingBag, UserRound, X } from 'lucide-react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';
import ModePicker from './ModePicker';

export function Logo({ name = 'Cake Magic', light = false }) {
  return (
    <Link to="/" className={`logo ${light ? 'logo-light' : ''}`} aria-label={`${name} home`}>
      <img className="logo-badge" src="/logo-badge.png" alt="" width="44" height="44" />
      <img className="logo-word" src={light ? '/logo-wordmark-white.png' : '/logo-wordmark.png'} alt={name} width="122" height="28" />
    </Link>
  );
}

const initials = (name = '') =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('');

function AccountButton() {
  const { store } = useStore();
  const { account, openAuth } = useAuth();
  if (store && store.accountsEnabled === false && !account) return null;
  if (account) {
    return (
      <Link to="/account" className="header-link header-account" aria-label="My account">
        <span className="avatar" aria-hidden="true">
          {initials(account.name)}
        </span>
        <span>{account.name.split(' ')[0]}</span>
      </Link>
    );
  }
  return (
    <>
      <button type="button" className="header-link" onClick={() => openAuth('login')}>
        <UserRound size={20} />
        <span>Log in</span>
      </button>
      <button type="button" className="header-link hide-sm" onClick={() => openAuth('signup')}>
        Sign up
      </button>
    </>
  );
}

// Search box shared by the header and the home hero. Typing filters the menu on the home page.
export function SearchBox({ big = false }) {
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const q = params.get('q') || '';

  const setQuery = (value) => {
    if (location.pathname !== '/') {
      navigate(value ? `/?q=${encodeURIComponent(value)}` : '/');
      return;
    }
    const next = new URLSearchParams(params);
    if (value) next.set('q', value);
    else next.delete('q');
    setParams(next, { replace: true });
  };

  return (
    <label className={`search ${big ? 'search-big' : ''}`}>
      <Search size={big ? 20 : 18} />
      <input type="search" value={q} onChange={(e) => setQuery(e.target.value)} placeholder="Search cakes, flavours…" aria-label="Search the menu" />
      {q && (
        <button type="button" onClick={() => setQuery('')} aria-label="Clear search">
          <X size={16} />
        </button>
      )}
    </label>
  );
}

export default function Header() {
  const { store, totals, offers, heroSearchVisible } = useStore();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const ref = useRef(null);
  const hideSearch = pathname === '/' && heroSearchVisible;

  // Sticky bars below the header need its real height, which changes on phones.
  useEffect(() => {
    const node = ref.current;
    if (!node || !('ResizeObserver' in window)) return undefined;
    const ro = new ResizeObserver(() => document.documentElement.style.setProperty('--header-h', `${node.offsetHeight}px`));
    ro.observe(node);
    return () => ro.disconnect();
  }, []);

  return (
    <div className="header-wrap" ref={ref}>
      {store?.announcement && <div className="announcement">{store.announcement}</div>}
      <header className="header">
        <div className="container header-inner">
          <Logo name={store?.name || 'Cake Magic'} />
          <ModePicker />
          <div className={`header-search ${hideSearch ? 'is-hidden' : ''}`}>
            <SearchBox />
          </div>
          <nav className="header-actions">
            {offers.length > 0 && (
              <button
                type="button"
                className="header-link hide-sm"
                onClick={() => {
                  if (pathname !== '/') navigate('/#offers');
                  else document.getElementById('offers')?.scrollIntoView({ block: 'start' });
                }}
              >
                <BadgePercent size={20} />
                <span>Offers</span>
              </button>
            )}
            <Link to="/orders" className="header-link">
              <Receipt size={20} />
              <span>Orders</span>
            </Link>
            <Link to="/cart" className="header-link cart-link">
              <ShoppingBag size={20} />
              <span>Cart</span>
              {totals.count > 0 && <b className="badge">{totals.count}</b>}
            </Link>
            <AccountButton />
          </nav>
        </div>
      </header>
    </div>
  );
}
