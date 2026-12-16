import { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import { money } from '../lib/pricing';
import Sheet from './Sheet';

export const SORTS = [
  { value: 'relevance', label: 'Popularity' },
  { value: 'price-asc', label: 'Price: low to high' },
  { value: 'price-desc', label: 'Price: high to low' },
  { value: 'name', label: 'Name: A to Z' },
];

export const PRICES = [
  { value: 'any', label: 'Any price', test: () => true },
  { value: 'u500', label: `Under ${money(500)}`, test: (p) => p < 500 },
  { value: '500-1000', label: `${money(500)} – ${money(1000)}`, test: (p) => p >= 500 && p <= 1000 },
  { value: '1000-2000', label: `${money(1000)} – ${money(2000)}`, test: (p) => p > 1000 && p <= 2000 },
  { value: '2000+', label: `Above ${money(2000)}`, test: (p) => p > 2000 },
];

export const EMPTY_FILTERS = { sort: 'relevance', price: 'any', eggless: 'any', bestseller: false, types: [] };

export function countFilters(f) {
  return (f.sort !== 'relevance') + (f.price !== 'any') + (f.eggless !== 'any') + Number(f.bestseller) + (f.types.length ? 1 : 0);
}

function Radio({ name, checked, onChange, children }) {
  return (
    <label className={`opt ${checked ? 'on' : ''}`}>
      <input type="radio" name={name} checked={checked} onChange={onChange} />
      <span className="opt-dot" aria-hidden="true" />
      <span>{children}</span>
    </label>
  );
}

function Tick({ checked, onChange, children }) {
  return (
    <label className={`opt ${checked ? 'on' : ''}`}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="opt-box" aria-hidden="true">
        {checked && <Check size={13} strokeWidth={3} />}
      </span>
      <span>{children}</span>
    </label>
  );
}

export default function FilterSheet({ open, initialTab = 'sort', filters, categories, onApply, onClose }) {
  const [draft, setDraft] = useState(filters);
  const [tab, setTab] = useState(initialTab);

  useEffect(() => {
    if (open) {
      setDraft(filters);
      setTab(initialTab);
    }
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (patch) => setDraft((d) => ({ ...d, ...patch }));
  const tabs = [
    { key: 'sort', label: 'Sort by', on: draft.sort !== 'relevance' },
    { key: 'price', label: 'Price', on: draft.price !== 'any' },
    { key: 'eggless', label: 'Egg / eggless', on: draft.eggless !== 'any' },
    { key: 'more', label: 'More filters', on: draft.bestseller },
    ...(categories.length > 1 ? [{ key: 'types', label: 'Cake type', on: draft.types.length > 0 }] : []),
  ];

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Filters"
      className="filter-sheet"
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={() => setDraft(EMPTY_FILTERS)}>
            Clear all
          </button>
          <button
            type="button"
            className="btn btn-primary btn-block"
            onClick={() => {
              onApply(draft);
              onClose();
            }}
          >
            Apply
          </button>
        </>
      }
    >
      <div className="filter-layout">
        <nav className="filter-tabs" aria-label="Filter groups">
          {tabs.map((t) => (
            <button type="button" key={t.key} className={tab === t.key ? 'on' : ''} onClick={() => setTab(t.key)}>
              {t.label}
              {t.on && <i aria-label="active" />}
            </button>
          ))}
        </nav>
        <div className="filter-opts">
          {tab === 'sort' && (
            <>
              <h3>Sort by</h3>
              {SORTS.map((s) => (
                <Radio key={s.value} name="sort" checked={draft.sort === s.value} onChange={() => set({ sort: s.value })}>
                  {s.label}
                </Radio>
              ))}
            </>
          )}
          {tab === 'price' && (
            <>
              <h3>Starting price</h3>
              {PRICES.map((p) => (
                <Radio key={p.value} name="price" checked={draft.price === p.value} onChange={() => set({ price: p.value })}>
                  {p.label}
                </Radio>
              ))}
            </>
          )}
          {tab === 'eggless' && (
            <>
              <h3>Egg or eggless</h3>
              <Radio name="egg" checked={draft.eggless === 'any'} onChange={() => set({ eggless: 'any' })}>
                Show all
              </Radio>
              <Radio name="egg" checked={draft.eggless === 'available'} onChange={() => set({ eggless: 'available' })}>
                Can be made eggless
              </Radio>
              <Radio name="egg" checked={draft.eggless === 'only'} onChange={() => set({ eggless: 'only' })}>
                100% eggless only
              </Radio>
            </>
          )}
          {tab === 'more' && (
            <>
              <h3>More filters</h3>
              <Tick checked={draft.bestseller} onChange={(v) => set({ bestseller: v })}>
                Bestsellers only
              </Tick>
            </>
          )}
          {tab === 'types' && (
            <>
              <h3>Cake type</h3>
              {categories.map((c) => (
                <Tick
                  key={c.key}
                  checked={draft.types.includes(c.key)}
                  onChange={(v) => set({ types: v ? [...draft.types, c.key] : draft.types.filter((k) => k !== c.key) })}
                >
                  {c.name}
                </Tick>
              ))}
            </>
          )}
        </div>
      </div>
    </Sheet>
  );
}
