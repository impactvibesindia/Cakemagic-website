import { useEffect, useState } from 'react';
import { useStore } from '../context/StoreContext';
import { kgLabel, money, unitPrice } from '../lib/pricing';
import { Bestseller, EggMark, Photo, Stepper } from './Bits';
import Sheet from './Sheet';

// Choose size, flavour, eggless and the message on the cake before adding it.
export default function ItemSheet() {
  const { sheet: product, closeSheet, addLine, toast, store } = useStore();
  const [choice, setChoice] = useState(null);
  const [qty, setQty] = useState(1);

  useEffect(() => {
    if (!product) return undefined;
    setChoice({
      variantId: product.variants[0]?.id,
      weightKg: product.weights[0],
      flavour: product.flavours[0] || '',
      eggless: product.egglessOnly,
      message: '',
    });
    setQty(1);
    return undefined;
  }, [product]);

  if (!product || !choice) return null;
  const each = unitPrice(product, choice);
  const set = (patch) => setChoice((c) => ({ ...c, ...patch }));
  const closed = store && !store.ordersOpen;

  const add = () => {
    addLine(
      {
        productId: product.id,
        variantId: product.variants.length ? choice.variantId : undefined,
        weightKg: product.weights.length ? choice.weightKg : undefined,
        flavour: choice.flavour || undefined,
        eggless: Boolean(choice.eggless),
        message: choice.message.trim() || undefined,
      },
      qty
    );
    toast(`${product.name} added to cart`);
    closeSheet();
  };

  return (
    <Sheet
      open
      onClose={closeSheet}
      label={product.name}
      footer={
        <>
          <Stepper value={qty} onMinus={() => setQty((q) => Math.max(1, q - 1))} onPlus={() => setQty((q) => Math.min(50, q + 1))} />
          <button type="button" className="btn btn-primary btn-block" onClick={add} disabled={closed}>
            {closed ? 'Not taking orders right now' : `Add item · ${money(each * qty)}`}
          </button>
        </>
      }
    >
          <div className="sheet-head">
            <Photo src={product.imageUrl} alt={product.name} className="sheet-photo" size={40} />
            <div>
              <div className="dish-marks">
                <EggMark product={product} />
                {product.bestseller && <Bestseller />}
              </div>
              <h2>{product.name}</h2>
              {product.description && <p className="muted">{product.description}</p>}
            </div>
          </div>

          {product.variants.length > 1 && (
            <fieldset className="choice-group">
              <legend>
                Size <small>Required · pick 1</small>
              </legend>
              {product.variants.map((v) => (
                <label key={v.id} className="choice">
                  <span>{v.label}</span>
                  <span className="choice-price">
                    {v.mrp && <s>{money(v.mrp)}</s>} {money(v.price)}
                  </span>
                  <input type="radio" name="size" checked={choice.variantId === v.id} onChange={() => set({ variantId: v.id })} />
                </label>
              ))}
            </fieldset>
          )}

          {product.weights.length > 0 && (
            <fieldset className="choice-group">
              <legend>
                Weight <small>Required · pick 1</small>
              </legend>
              <div className="pill-choices">
                {product.weights.map((kg) => (
                  <label key={kg} className={`pill-choice ${choice.weightKg === kg ? 'on' : ''}`}>
                    <input type="radio" name="weight" checked={choice.weightKg === kg} onChange={() => set({ weightKg: kg })} />
                    <strong>{kgLabel(kg)}</strong>
                    <small>{money(unitPrice(product, { ...choice, weightKg: kg }))}</small>
                  </label>
                ))}
              </div>
            </fieldset>
          )}

          {product.flavours.length > 0 && (
            <fieldset className="choice-group">
              <legend>
                Flavour <small>Required · pick 1</small>
              </legend>
              {product.flavours.map((f) => (
                <label key={f} className="choice">
                  <span>{f}</span>
                  <span />
                  <input type="radio" name="flavour" checked={choice.flavour === f} onChange={() => set({ flavour: f })} />
                </label>
              ))}
            </fieldset>
          )}

          {product.egglessAvailable && !product.egglessOnly && (
            <fieldset className="choice-group">
              <legend>Egg or eggless</legend>
              <label className="choice">
                <span>
                  <span className="egg-mark has-egg">
                    <i />
                  </span>{' '}
                  With egg
                </span>
                <span />
                <input type="radio" name="egg" checked={!choice.eggless} onChange={() => set({ eggless: false })} />
              </label>
              <label className="choice">
                <span>
                  <span className="egg-mark is-eggless">
                    <i />
                  </span>{' '}
                  Eggless
                </span>
                <span className="choice-price">{product.egglessExtra ? `+ ${money(unitPrice(product, { ...choice, eggless: true }) - unitPrice(product, { ...choice, eggless: false }))}` : 'No extra charge'}</span>
                <input type="radio" name="egg" checked={choice.eggless} onChange={() => set({ eggless: true })} />
              </label>
            </fieldset>
          )}

          <fieldset className="choice-group">
            <legend>
              Message on the cake <small>Optional</small>
            </legend>
            <input
              className="input"
              value={choice.message}
              maxLength={60}
              onChange={(e) => set({ message: e.target.value })}
              placeholder="Happy Birthday Riya!"
            />
            <small className="muted">{60 - choice.message.length} characters left</small>
          </fieldset>
    </Sheet>
  );
}
