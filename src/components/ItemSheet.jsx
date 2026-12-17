import { useEffect, useState } from 'react';
import { CaseUpper, Circle, CircleAlert, Hash, Heart, RectangleHorizontal, Shapes, Square } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ABOVE_KG, MAX_KG, SHAPE_DETAILS, designHint, flavoursFor, sizeAt } from '../lib/cakeOptions';
import { cakeLists, kgLabel, money, unitPrice } from '../lib/pricing';
import { Bestseller, EggMark, Photo, Stepper } from './Bits';
import Sheet from './Sheet';

const SHAPE_ICONS = { round: Circle, square: Square, rectangle: RectangleHorizontal, heart: Heart, number: Hash, alphabet: CaseUpper, custom: Shapes };

const plusPerKg = (extra) => (extra ? `+${money(extra)}/kg` : '');

// One question: pick one of the pills. `hint` says what is needed, `error` what is missing.
function Choices({ id, title, hint = 'Required · pick 1', error, children }) {
  return (
    <fieldset className={`choice-group ${error ? 'choice-missing' : ''}`} id={id}>
      <legend>
        {title} <small>{hint}</small>
      </legend>
      {children}
      {error && (
        <p className="choice-error" role="alert">
          <CircleAlert size={15} /> {error}
        </p>
      )}
    </fieldset>
  );
}

function Pill({ name, on, onPick, icon: Icon, note, children }) {
  return (
    <label className={`tap-pill ${on ? 'on' : ''}`}>
      <input type="radio" name={name} checked={on} onChange={onPick} />
      {Icon && <Icon size={16} strokeWidth={2} aria-hidden="true" />}
      <span>{children}</span>
      {note && <small>{note}</small>}
    </label>
  );
}

// What the window opens with: the choices of a cart line being changed, or the cake as it is on the menu.
function startChoice(product, line) {
  const { cake } = product;
  const lists = cakeLists();
  const kept = (list, value, key = 'name') => (list.some((o) => o[key] === value) ? value : '');
  const base = {
    variantId: product.variants[0]?.id,
    weightKg: product.weights[0],
    flavour: product.flavours[0] || '',
    eggless: product.egglessOnly,
    message: '',
    ...line,
  };
  if (!cake) return base;
  const flavours = flavoursFor(cake, lists);
  const size = product.variants.find((v) => v.id === line?.variantId);
  return {
    ...base,
    // A flavour is never picked for the customer, unless the cake comes in one flavour only.
    flavour: flavours.length === 1 ? flavours[0].name : kept(flavours, line?.flavour),
    weightKg: line?.weightKg || (cake.weights.includes(size?.weightKg) ? size.weightKg : cake.weights[0]),
    cakeType: kept(lists.types, line?.cakeType) || lists.types[0]?.name || '',
    cakeCategory: kept(lists.categories, line?.cakeCategory) || cake.category,
    shape: kept(lists.shapes, line?.shape, 'key') || lists.shapes[0]?.key || '',
    shapeNote: line?.shapeNote || '',
    designNote: line?.designNote || '',
  };
}

// Choose flavour, egg or eggless, cake type, category, weight, shape and the message before adding a cake.
export default function ItemSheet() {
  const { sheet, closeSheet, addLine, replaceLine, toast, store } = useStore();
  const product = sheet?.product;
  const editing = sheet?.line;
  const [choice, setChoice] = useState(null);
  const [qty, setQty] = useState(1);
  const [missing, setMissing] = useState({});

  useEffect(() => {
    if (!product) return undefined;
    setChoice(startChoice(product, editing));
    setQty(editing?.quantity || 1);
    setMissing({});
    return undefined;
  }, [product, editing]);

  if (!product || !choice) return null;
  const { cake } = product;
  const lists = cakeLists();
  const flavours = cake ? flavoursFor(cake, lists) : [];
  const byWeight = Boolean(cake?.weights.length);
  const above = byWeight && !cake.weights.includes(choice.weightKg);
  const shapeAsk = cake && SHAPE_DETAILS[choice.shape];
  const hint = cake ? designHint(choice.cakeCategory) : '';
  const each = unitPrice(product, choice);
  const set = (patch) => {
    setChoice((c) => ({ ...c, ...patch }));
    setMissing((m) => Object.fromEntries(Object.entries(m).filter(([key]) => !(key in patch))));
  };
  const closed = store && !store.ordersOpen;

  const add = () => {
    const gaps = {};
    if (cake && flavours.length > 1 && !choice.flavour) gaps.flavour = `Pick a flavour for your ${product.name}.`;
    if (shapeAsk && !choice.shapeNote.trim()) gaps.shapeNote = `${shapeAsk.label} Please fill this in.`;
    if (Object.keys(gaps).length) {
      setMissing(gaps);
      document.getElementById(gaps.flavour ? 'ask-flavour' : 'ask-shape')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      return;
    }
    const line = {
      productId: product.id,
      variantId: product.variants.length && !byWeight ? choice.variantId : undefined,
      weightKg: byWeight || product.weights.length ? choice.weightKg : undefined,
      flavour: choice.flavour || undefined,
      eggless: Boolean(choice.eggless),
      message: choice.message?.trim() || undefined,
      ...(cake && {
        cakeType: choice.cakeType || undefined,
        cakeCategory: choice.cakeCategory || undefined,
        shape: choice.shape || undefined,
        shapeNote: (shapeAsk && choice.shapeNote.trim()) || undefined,
        designNote: (hint && choice.designNote.trim()) || undefined,
      }),
    };
    if (editing) replaceLine(editing.key, line, qty);
    else addLine(line, qty);
    toast(editing ? `${product.name} updated` : `${product.name} added to cart`);
    closeSheet();
  };

  const summary = cake
    ? [byWeight && kgLabel(choice.weightKg), choice.flavour, choice.eggless ? 'Eggless' : 'With egg', choice.cakeType, lists.shapes.find((s) => s.key === choice.shape)?.name].filter(Boolean).join(' · ')
    : '';

  return (
    <Sheet
      open
      onClose={closeSheet}
      label={product.name}
      footer={
        <>
          {summary && <p className="sheet-summary">{summary}</p>}
          <Stepper value={qty} onMinus={() => setQty((q) => Math.max(1, q - 1))} onPlus={() => setQty((q) => Math.min(50, q + 1))} />
          <button type="button" className="btn btn-primary btn-block" onClick={add} disabled={closed}>
            {closed ? 'Not taking orders right now' : `${editing ? 'Update item' : 'Add item'} · ${money(each * qty)}`}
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

      {!byWeight && product.variants.length > 1 && (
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

      {!cake && product.weights.length > 0 && (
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

      {!cake && product.flavours.length > 0 && (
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

      {cake && flavours.length > 0 && (
        <Choices id="ask-flavour" title="Cake flavour" hint={flavours.length === 1 ? 'This cake comes in its own flavour' : undefined} error={missing.flavour}>
          {[...new Set(flavours.map((f) => f.group || ''))].map((group) => (
            <div key={group} className="pill-set">
              {group && <h3>{group}</h3>}
              <div className="tap-pills">
                {flavours
                  .filter((f) => (f.group || '') === group)
                  .map((f) => (
                    <Pill key={f.name} name="flavour" on={choice.flavour === f.name} onPick={() => set({ flavour: f.name })} note={plusPerKg(f.extra)}>
                      {f.name}
                    </Pill>
                  ))}
              </div>
            </div>
          ))}
        </Choices>
      )}

      {product.egglessAvailable && !product.egglessOnly && (
        <fieldset className="choice-group">
          <legend>
            Egg or eggless {cake && <small>Required · pick 1</small>}
          </legend>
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
            <span className="choice-price">
              {product.egglessExtra ? `+ ${money(unitPrice(product, { ...choice, eggless: true }) - unitPrice(product, { ...choice, eggless: false }))}` : 'No extra charge'}
            </span>
            <input type="radio" name="egg" checked={choice.eggless} onChange={() => set({ eggless: true })} />
          </label>
        </fieldset>
      )}

      {cake && lists.types.length > 0 && (
        <Choices title="Cake type" hint="Frosting and finishing · pick 1">
          <div className="tap-pills">
            {lists.types.map((t) => (
              <Pill key={t.name} name="cake-type" on={choice.cakeType === t.name} onPick={() => set({ cakeType: t.name })} note={plusPerKg(t.extra)}>
                {t.name}
              </Pill>
            ))}
          </div>
        </Choices>
      )}

      {cake && lists.categories.length > 0 && (
        <Choices title="Cake category">
          <div className="tap-pills">
            {lists.categories.map((c) => (
              <Pill key={c.name} name="cake-category" on={choice.cakeCategory === c.name} onPick={() => set({ cakeCategory: c.name })} note={plusPerKg(c.extra)}>
                {c.name}
              </Pill>
            ))}
          </div>
          {hint && (
            <label className="choice-detail">
              <span>
                Tell us about the design <small>Optional</small>
              </span>
              <textarea className="input" rows={2} value={choice.designNote} maxLength={200} onChange={(e) => set({ designNote: e.target.value })} placeholder={hint} />
            </label>
          )}
        </Choices>
      )}

      {byWeight && (
        <Choices title="Cake weight" hint={cake.weights[0] > 0.5 ? `Required · pick 1 · this cake starts at ${kgLabel(cake.weights[0])}` : undefined}>
          <div className="pill-choices">
            {cake.weights.map((kg) => {
              const mrp = sizeAt(cake, kg)?.mrp;
              return (
                <label key={kg} className={`pill-choice ${choice.weightKg === kg ? 'on' : ''}`}>
                  <input type="radio" name="weight" checked={choice.weightKg === kg} onChange={() => set({ weightKg: kg })} />
                  <strong>{kgLabel(kg)}</strong>
                  <small>
                    {mrp && <s>{money(mrp)}</s>} {money(unitPrice(product, { ...choice, weightKg: kg }))}
                  </small>
                </label>
              );
            })}
            {cake.above && (
              <label className={`pill-choice ${above ? 'on' : ''}`}>
                <input type="radio" name="weight" checked={above} onChange={() => set({ weightKg: Math.max(ABOVE_KG, cake.weights[cake.weights.length - 1]) + 1 })} />
                <strong>{ABOVE_KG} kg &amp; above</strong>
                <small>{above ? money(each) : 'Choose the kg'}</small>
              </label>
            )}
          </div>
          {above && (
            <div className="choice-detail weight-more">
              <span>
                How many kg? <small>For more than {MAX_KG} kg, please call us</small>
              </span>
              <Stepper
                value={kgLabel(choice.weightKg)}
                onMinus={() => set({ weightKg: Math.max(ABOVE_KG + 0.5, choice.weightKg - 0.5) })}
                onPlus={() => set({ weightKg: Math.min(MAX_KG, choice.weightKg + 0.5) })}
              />
            </div>
          )}
        </Choices>
      )}

      {cake && lists.shapes.length > 0 && (
        <Choices id="ask-shape" title="Cake shape" error={missing.shapeNote}>
          <div className="tap-pills">
            {lists.shapes.map((s) => (
              <Pill key={s.key} name="shape" icon={SHAPE_ICONS[s.key]} on={choice.shape === s.key} onPick={() => set({ shape: s.key, shapeNote: '' })} note={plusPerKg(s.extra)}>
                {s.name}
              </Pill>
            ))}
          </div>
          {shapeAsk && (
            <label className="choice-detail">
              <span>{shapeAsk.label}</span>
              <input className="input" value={choice.shapeNote} maxLength={shapeAsk.max} onChange={(e) => set({ shapeNote: e.target.value })} placeholder={shapeAsk.placeholder} />
            </label>
          )}
        </Choices>
      )}

      <fieldset className="choice-group">
        <legend>
          Message on the cake <small>Optional</small>
        </legend>
        <input className="input" value={choice.message} maxLength={60} onChange={(e) => set({ message: e.target.value })} placeholder="Happy Birthday Riya!" />
        <small className="muted">{60 - choice.message.length} characters left</small>
      </fieldset>
    </Sheet>
  );
}
