import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { fetchStore, instantStore, storageKey } from '../lib/api';
import { weightAllowed } from '../lib/cakeOptions';
import { deliveryFee, discountFor, lineLabel, setCakeLists, setCurrency, unitPrice } from '../lib/pricing';

const StoreContext = createContext(null);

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
    /* storage blocked: the cart lasts for this visit only */
  }
};

// The same cake with the same choices is one line; any difference makes a new one.
const lineKey = (l) =>
  [l.productId, l.variantId, l.weightKg, l.eggless ? 'e' : '', l.flavour, l.message, l.cakeType, l.cakeCategory, l.shape, l.shapeNote, l.designNote].map((v) => v || '').join('|');

const useSettings = (store) => {
  setCurrency(store.currency);
  setCakeLists(store.cakeOptions);
};

// The last menu seen is kept so a returning visitor sees it at once while it refreshes.
const CACHE_KEY = storageKey('cm_store_cache');
const ORDERS_KEY = storageKey('cm_my_orders');
const COUPON_KEY = storageKey('cm_coupon_v2');
const cached = () => {
  const data = instantStore() || read(CACHE_KEY, null);
  if (data?.store) useSettings(data.store);
  return data?.store ? data : null;
};

export function StoreProvider({ children }) {
  const [state, setState] = useState(() => {
    const data = cached();
    return { status: data ? 'ready' : 'loading', data, error: null };
  });
  const [heroSearchVisible, setHeroSearchVisible] = useState(false);
  const [cart, setCart] = useState(() => read('cm_cart_v2', []));
  const [coupon, setCoupon] = useState(() => read(COUPON_KEY, null)); // public offer object
  const [fulfilment, setFulfilment] = useState(() => read('cm_fulfilment', 'delivery'));
  const [sheet, setSheet] = useState(null); // { product, line } - line when a cart line is being changed
  const [toasts, setToasts] = useState([]);
  const [orders, setOrders] = useState(() => read(ORDERS_KEY, []));
  const toastId = useRef(0);

  const load = useCallback(() => {
    setState((s) => ({ ...s, status: s.data ? 'ready' : 'loading', error: null }));
    fetchStore()
      .then((data) => {
        useSettings(data.store);
        write(CACHE_KEY, data);
        setState({ status: 'ready', data, error: null });
      })
      .catch((error) => setState((s) => ({ status: s.data ? 'ready' : 'error', data: s.data, error })));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => write('cm_cart_v2', cart), [cart]);
  useEffect(() => write(COUPON_KEY, coupon), [coupon]);
  useEffect(() => write('cm_fulfilment', fulfilment), [fulfilment]);
  useEffect(() => write(ORDERS_KEY, orders), [orders]);

  const data = state.data;
  const productById = useMemo(() => new Map((data?.products || []).map((p) => [p.id, p])), [data]);

  // Once the menu is in, drop cart lines whose cake or size is gone.
  useEffect(() => {
    if (!data) return;
    setCart((list) =>
      list.filter((l) => {
        const p = productById.get(l.productId);
        if (!p) return false;
        if (p.cake?.weights.length && l.weightKg) return weightAllowed(p.cake, l.weightKg);
        if (p.variants.length && !p.variants.some((v) => v.id === l.variantId)) return false;
        return true;
      })
    );
    if (!data.store.deliveryEnabled && fulfilment === 'delivery') setFulfilment('pickup');
    if (!data.store.pickupEnabled && fulfilment === 'pickup') setFulfilment('delivery');
  }, [data, productById]); // eslint-disable-line react-hooks/exhaustive-deps

  const toast = useCallback((message, tone = 'default') => {
    toastId.current += 1;
    const id = toastId.current;
    setToasts((t) => [...t, { id, message, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 2600);
  }, []);

  const addLine = useCallback(
    (line, quantity = 1) => {
      const key = lineKey(line);
      setCart((list) => {
        const found = list.find((l) => l.key === key);
        if (found) return list.map((l) => (l.key === key ? { ...l, quantity: Math.min(50, l.quantity + quantity) } : l));
        return [...list, { ...line, key, quantity }];
      });
    },
    []
  );

  // Changed choices stay in the same place in the cart, or join a line that is already the same.
  const replaceLine = useCallback((oldKey, line, quantity) => {
    const key = lineKey(line);
    setCart((list) => {
      const twin = key !== oldKey && list.find((l) => l.key === key);
      const next = { ...line, key, quantity: Math.min(50, quantity + (twin ? twin.quantity : 0)) };
      return list.filter((l) => l !== twin).map((l) => (l.key === oldKey ? next : l));
    });
  }, []);

  const setQty = useCallback((key, quantity) => {
    setCart((list) => (quantity <= 0 ? list.filter((l) => l.key !== key) : list.map((l) => (l.key === key ? { ...l, quantity: Math.min(50, quantity) } : l))));
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
    setCoupon(null);
  }, []);

  const rememberOrder = useCallback((order, phone) => {
    setOrders((list) => [{ orderNo: order.orderNo, phone, total: order.total, createdAt: order.createdAt, dueAt: order.dueAt }, ...list.filter((o) => o.orderNo !== order.orderNo)].slice(0, 20));
  }, []);

  // Cart lines with names and prices from the live menu.
  const lines = useMemo(
    () =>
      cart
        .map((l) => {
          const p = productById.get(l.productId);
          if (!p) return null;
          return { ...l, product: p, label: lineLabel(p, l), price: unitPrice(p, l) };
        })
        .filter(Boolean),
    [cart, productById]
  );

  const totals = useMemo(() => {
    const count = lines.reduce((s, l) => s + l.quantity, 0);
    const subtotal = Math.round(lines.reduce((s, l) => s + l.price * l.quantity, 0) * 100) / 100;
    const { discount, freeDelivery } = discountFor(coupon, subtotal);
    const delivery = data ? deliveryFee(data.store, subtotal, fulfilment, freeDelivery) : 0;
    const couponShort = coupon && subtotal < (coupon.minOrder || 0) ? coupon.minOrder - subtotal : 0;
    return { count, subtotal, discount, delivery, couponShort, total: Math.max(0, subtotal - discount) + delivery };
  }, [lines, coupon, data, fulfilment]);

  const countFor = useCallback((productId) => cart.filter((l) => l.productId === productId).reduce((s, l) => s + l.quantity, 0), [cart]);
  const lastLineFor = useCallback((productId) => [...cart].reverse().find((l) => l.productId === productId), [cart]);

  const value = {
    status: state.status,
    error: state.error,
    reload: load,
    store: data?.store,
    categories: data?.categories || [],
    products: data?.products || [],
    offers: data?.offers || [],
    productById,
    cart,
    lines,
    totals,
    addLine,
    replaceLine,
    setQty,
    clearCart,
    countFor,
    lastLineFor,
    coupon,
    setCoupon,
    fulfilment,
    setFulfilment,
    sheet,
    openSheet: (product, line) => setSheet({ product, line }),
    closeSheet: () => setSheet(null),
    toasts,
    toast,
    orders,
    rememberOrder,
    heroSearchVisible,
    setHeroSearchVisible,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export const useStore = () => useContext(StoreContext);
