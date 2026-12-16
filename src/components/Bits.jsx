import { useState } from 'react';
import { CakeSlice, Minus, Plus, Star } from 'lucide-react';
import { useStore } from '../context/StoreContext';

// Square marker like a food-type symbol: green for 100% eggless, brown when the cake contains egg.
export function EggMark({ product }) {
  const eggless = product.egglessOnly;
  return (
    <span className={`egg-mark ${eggless ? 'is-eggless' : 'has-egg'}`} title={eggless ? '100% eggless' : product.egglessAvailable ? 'Contains egg · eggless on request' : 'Contains egg'}>
      <i />
    </span>
  );
}

export function Bestseller() {
  return (
    <span className="bestseller">
      <Star size={12} fill="currentColor" strokeWidth={0} /> Bestseller
    </span>
  );
}

// Photo with a plain tile when there is none or it fails to load.
export function Photo({ src, alt = '', className = '', size }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <span className={`photo photo-empty ${className}`} aria-hidden="true">
        <CakeSlice size={size || 28} strokeWidth={1.5} />
      </span>
    );
  }
  return <img className={`photo ${className}`} src={src} alt={alt} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setFailed(true)} />;
}

export function Stepper({ value, onMinus, onPlus, size = 'md', max = 50 }) {
  return (
    <div className={`stepper stepper-${size}`}>
      <button type="button" onClick={onMinus} aria-label="Remove one">
        <Minus size={16} strokeWidth={2.6} />
      </button>
      <span aria-live="polite">{value}</span>
      <button type="button" onClick={onPlus} aria-label="Add one" disabled={value >= max}>
        <Plus size={16} strokeWidth={2.6} />
      </button>
    </div>
  );
}

// ADD button that turns into a stepper once the cake is in the cart.
export function AddControl({ product, disabled }) {
  const { countFor, lastLineFor, setQty, addLine, openSheet, toast } = useStore();
  const count = countFor(product.id);
  const customisable = product.variants.length > 1 || product.weights.length > 0 || product.flavours.length > 0 || (product.egglessAvailable && !product.egglessOnly);

  const add = () => {
    if (customisable) return openSheet(product);
    addLine({ productId: product.id, variantId: product.variants[0]?.id, eggless: product.egglessOnly });
    toast(`${product.name} added`);
  };

  if (disabled) {
    return (
      <div className="add-wrap">
        <button type="button" className="add-btn" disabled>
          ADD
        </button>
      </div>
    );
  }

  return (
    <div className="add-wrap">
      {count > 0 ? (
        <Stepper
          value={count}
          onMinus={() => {
            const last = lastLineFor(product.id);
            if (last) setQty(last.key, last.quantity - 1);
          }}
          onPlus={() => {
            const last = lastLineFor(product.id);
            if (last) setQty(last.key, last.quantity + 1);
          }}
        />
      ) : (
        <button type="button" className="add-btn" onClick={add}>
          ADD
          <Plus size={14} strokeWidth={3} />
        </button>
      )}
      {customisable && <small className="add-note">customisable</small>}
    </div>
  );
}

export function Toasts() {
  const { toasts } = useStore();
  return (
    <div className="toasts" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast toast-${t.tone}`}>
          {t.message}
        </div>
      ))}
    </div>
  );
}
