import { useEffect } from 'react';
import { Link, Route, Routes, useLocation } from 'react-router-dom';
import AuthSheet from './components/AuthSheet';
import { Toasts } from './components/Bits';
import Header from './components/Header';
import ItemSheet from './components/ItemSheet';
import { CartBar, Footer } from './components/Layout';
import { useStore } from './context/StoreContext';
import { keepVisit, tellStep } from './lib/api';
import Account from './pages/Account';
import Cart from './pages/Cart';
import Home from './pages/Home';
import MyOrders from './pages/MyOrders';
import OrderStatus from './pages/OrderStatus';

function Loading() {
  return (
    <main className="container page" aria-busy="true">
      <div className="boot">
        <img className="boot-logo" src="/logo-badge.png" alt="Cake Magic" width="96" height="96" />
        <p className="muted">Getting today's menu ready…</p>
      </div>
    </main>
  );
}

function LoadError() {
  const { error, reload } = useStore();
  return (
    <main className="container page narrow">
      <div className="empty">
        <h1>The menu did not load</h1>
        <p className="muted">{error?.message || 'Please try again in a moment.'}</p>
        <button type="button" className="btn btn-primary" onClick={reload}>
          Try again
        </button>
      </div>
    </main>
  );
}

function NotFound() {
  return (
    <main className="container page narrow">
      <div className="empty">
        <h1>Page not found</h1>
        <Link to="/" className="btn btn-primary">
          Go to the menu
        </Link>
      </div>
    </main>
  );
}

export default function App() {
  const { status, store, cart } = useStore();
  const { pathname, search } = useLocation();

  // Visits from the WhatsApp bot: the enquiry they belong to, and how far they got.
  useEffect(() => {
    const token = new URLSearchParams(search).get('wa');
    if (token) {
      keepVisit(token);
      // The code is private, so it does not stay in an address that gets shared.
      const { pathname: path, search: query } = window.location;
      const rest = new URLSearchParams(query);
      rest.delete('wa');
      window.history.replaceState(window.history.state, '', path + (rest.size ? `?${rest}` : ''));
    }
    tellStep('open');
  }, [search]);
  const hasCake = cart.length > 0;
  useEffect(() => {
    if (!hasCake) return;
    tellStep('cart');
    if (pathname === '/cart') tellStep('checkout');
  }, [hasCake, pathname]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  useEffect(() => {
    if (store?.name) document.title = `${store.name} · Order cakes online`;
  }, [store?.name]);

  let body;
  if (status === 'loading') body = <Loading />;
  else if (status === 'error') body = <LoadError />;
  else {
    body = (
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/cart" element={<Cart />} />
        <Route path="/orders" element={<MyOrders />} />
        <Route path="/account" element={<Account />} />
        <Route path="/order/:orderNo" element={<OrderStatus />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    );
  }

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <Header />
      {body}
      <Footer />
      <CartBar />
      <ItemSheet />
      <AuthSheet />
      <Toasts />
    </>
  );
}
