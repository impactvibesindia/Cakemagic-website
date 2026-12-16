import { useEffect, useRef, useState } from 'react';
import { Bike, Check, ChevronDown, MapPin, Store as StoreIcon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';

// "Delivery / Pickup" switch shown as a small popover menu.
export default function ModePicker({ variant = 'header' }) {
  const { store, fulfilment, setFulfilment } = useStore();
  const { account } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!store) return null;
  const options = [
    store.deliveryEnabled && { value: 'delivery', label: 'Delivery', icon: Bike, note: store.deliveryNote || 'To your door at your chosen time' },
    store.pickupEnabled && { value: 'pickup', label: 'Pickup', icon: StoreIcon, note: store.address ? `From ${store.address}` : 'Collect from our shop' },
  ].filter(Boolean);
  const current = options.find((o) => o.value === fulfilment) || options[0];
  if (!current) return null;
  const single = options.length < 2;
  // Delivery shows the customer's own saved address; the shop address lives in the footer.
  const home = account?.addresses?.[0];
  const subtitle = fulfilment === 'pickup' ? 'Pick up from our shop' : home ? `${home.label} · ${home.line}` : 'Add your address at checkout';

  return (
    <div className={`mode mode-${variant}`} ref={ref}>
      <button type="button" className="mode-btn" onClick={() => !single && setOpen((v) => !v)} aria-expanded={open} aria-haspopup={!single}>
        <MapPin size={18} className="accent" />
        <span className="mode-text">
          <strong>{current.label}</strong>
          {variant === 'header' && <small>{subtitle}</small>}
        </span>
        {!single && <ChevronDown size={16} />}
      </button>
      {open && (
        <div className="mode-pop" role="menu">
          {options.map(({ value, label, icon: I, note }) => (
            <button
              type="button"
              role="menuitemradio"
              aria-checked={value === fulfilment}
              key={value}
              className={value === fulfilment ? 'on' : ''}
              onClick={() => {
                setFulfilment(value);
                setOpen(false);
              }}
            >
              <I size={20} />
              <span>
                <strong>{label}</strong>
                <small>{note}</small>
              </span>
              {value === fulfilment && <Check size={18} />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
