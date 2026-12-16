import { useEffect, useMemo, useRef, useState } from 'react';
import { BadgePercent, Bike, Check, Clock, List, SlidersHorizontal, Store as StoreIcon, X } from 'lucide-react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { AddControl, Bestseller, EggMark, Photo } from '../components/Bits';
import DishCard from '../components/DishCard';
import FilterSheet, { EMPTY_FILTERS, PRICES, countFilters } from '../components/FilterSheet';
import { SearchBox } from '../components/Header';
import ModePicker from '../components/ModePicker';
import { useStore } from '../context/StoreContext';
import { money, offerCondition, offerText, priceRange, sizeSummary } from '../lib/pricing';

// Shown until the bakery adds its own banner under CRM › Website › Storefront.
const DEFAULT_BANNER = 'https://images.unsplash.com/photo-1535141192574-5d4897c12636?auto=format&fit=crop&q=78&w=1800';

function Hero() {
  const { store, setHeroSearchVisible } = useStore();
  const searchRef = useRef(null);

  useEffect(() => {
    const node = searchRef.current;
    if (!node || !('IntersectionObserver' in window)) return undefined;
    const observer = new IntersectionObserver(([entry]) => setHeroSearchVisible(entry.isIntersecting), { rootMargin: '-80px 0px 0px 0px' });
    observer.observe(node);
    return () => {
      observer.disconnect();
      setHeroSearchVisible(false);
    };
  }, [setHeroSearchVisible]);

  const facts = [];
  if (store.deliveryEnabled) {
    let text = `Delivery ${money(store.deliveryFee)}`;
    if (!store.deliveryFee) text = 'Free delivery';
    else if (store.freeDeliveryAbove) text = `Free delivery above ${money(store.freeDeliveryAbove)}`;
    facts.push({ icon: Bike, text });
  }
  if (store.pickupEnabled) facts.push({ icon: StoreIcon, text: 'Pickup available' });
  if (store.leadTimeHours) facts.push({ icon: Clock, text: `Ready in ${store.leadTimeHours} hrs` });

  return (
    <section className="hero" style={{ '--hero-img': `url("${store.bannerImage || DEFAULT_BANNER}")` }}>
      <div className="hero-inner">
        <span className={`hero-status ${store.ordersOpen ? 'open' : 'closed'}`}>
          <i /> {store.ordersOpen ? 'Taking orders now' : 'Closed for online orders'}
        </span>
        <div className="hero-brand">
          <img className="hero-logo" src="/logo-badge.png" alt="" width="92" height="92" />
          <h1>
            <img className="hero-word" src="/logo-wordmark-white.png" alt={store.name} width="400" height="93" />
          </h1>
        </div>
        <p className="hero-tagline">{store.tagline || 'Fresh cakes, baked to order'}</p>
        <div className="hero-search" ref={searchRef}>
          <ModePicker variant="hero" />
          <span className="hero-search-sep" aria-hidden="true" />
          <SearchBox big />
        </div>
        <ul className="hero-facts">
          {facts.map(({ icon: I, text }) => (
            <li key={text}>
              <I size={15} /> {text}
            </li>
          ))}
          {store.minOrder > 0 && <li>Min. order {money(store.minOrder)}</li>}
        </ul>
        {!store.ordersOpen && store.closedMessage && <p className="hero-closed">{store.closedMessage}</p>}
      </div>
    </section>
  );
}

function OffersRow() {
  const { offers, coupon, setCoupon, toast } = useStore();
  if (!offers.length) return null;
  return (
    <section className="section" id="offers">
      <h2 className="section-title">Offers for you</h2>
      <div className="h-scroll offers">
        {offers.map((o) => {
          const applied = coupon?.code === o.code;
          return (
            <div key={o.code} className="offer" style={{ '--c': o.colour }}>
              <BadgePercent size={30} />
              <div>
                <strong>{offerText(o)}</strong>
                <span>{o.title}</span>
                <small>
                  Use <b>{o.code}</b>
                  {offerCondition(o) ? ` · ${offerCondition(o)}` : ''}
                </small>
              </div>
              <button
                type="button"
                className={applied ? 'applied' : ''}
                onClick={() => {
                  if (applied) return setCoupon(null);
                  setCoupon(o);
                  toast(`${o.code} will be applied at checkout`);
                }}
              >
                {applied ? (
                  <>
                    <Check size={14} /> Applied
                  </>
                ) : (
                  'Apply'
                )}
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function TypeCircles({ groups, onPick }) {
  if (groups.length < 2) return null;
  return (
    <section className="section">
      <h2 className="section-title">What are you celebrating?</h2>
      <div className="h-scroll circles">
        {groups.map(({ category, items }) => (
          <button type="button" key={category.key} className="circle" onClick={() => onPick(category.key)}>
            <Photo src={category.imageUrl || items.find((p) => p.imageUrl)?.imageUrl} alt="" className="circle-photo" />
            <span>{category.name}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

function BestsellerRow() {
  const { products, openSheet, store } = useStore();
  const list = products.filter((p) => p.bestseller).slice(0, 12);
  if (list.length < 2) return null;
  return (
    <section className="section">
      <h2 className="section-title">Bestsellers</h2>
      <div className="h-scroll bests">
        {list.map((p) => {
          const range = priceRange(p);
          return (
            <article key={p.id} className="best-card">
              <button type="button" className="best-photo-btn" onClick={() => openSheet(p)} aria-label={`See ${p.name}`}>
                <Photo src={p.imageUrl} alt={p.name} className="best-photo" />
                <span className="best-shade" />
                <span className="best-price">
                  {range.from !== range.to && <small>from </small>}
                  {money(range.from)}
                </span>
              </button>
              <div className="best-info">
                <div className="dish-marks">
                  <EggMark product={p} />
                  <Bestseller />
                </div>
                <h3>{p.name}</h3>
                <p>{sizeSummary(p) || p.tags[0] || ''}</p>
              </div>
              <AddControl product={p} disabled={store && !store.ordersOpen} />
            </article>
          );
        })}
      </div>
    </section>
  );
}

export default function Home() {
  const { categories, products, heroSearchVisible } = useStore();
  const [params] = useSearchParams();
  const location = useLocation();
  const q = (params.get('q') || '').trim().toLowerCase();
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [sheet, setSheet] = useState(null); // filter drawer tab, or null
  const [active, setActive] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const sectionRefs = useRef({});
  const resultsRef = useRef(null);

  useEffect(() => {
    if (location.hash === '#offers') document.getElementById('offers')?.scrollIntoView({ block: 'start' });
  }, [location.hash]);

  const groups = useMemo(() => {
    const catName = Object.fromEntries(categories.map((c) => [c.key, c.name]));
    const priceTest = PRICES.find((p) => p.value === filters.price)?.test || (() => true);
    let list = products.filter((p) => {
      if (filters.eggless === 'available' && !p.egglessAvailable) return false;
      if (filters.eggless === 'only' && !p.egglessOnly) return false;
      if (filters.bestseller && !p.bestseller) return false;
      if (filters.types.length && !filters.types.includes(p.category)) return false;
      if (!priceTest(priceRange(p).from)) return false;
      if (q) {
        const text = [p.name, p.description, catName[p.category], ...p.tags, ...p.flavours, ...p.variants.map((v) => v.label)].join(' ').toLowerCase();
        if (!q.split(/\s+/).every((word) => text.includes(word))) return false;
      }
      return true;
    });
    if (filters.sort === 'price-asc') list = [...list].sort((a, b) => priceRange(a).from - priceRange(b).from);
    if (filters.sort === 'price-desc') list = [...list].sort((a, b) => priceRange(b).from - priceRange(a).from);
    if (filters.sort === 'name') list = [...list].sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }));
    return categories.map((category) => ({ category, items: list.filter((p) => p.category === category.key) })).filter((g) => g.items.length);
  }, [categories, products, filters, q]);

  const allGroups = useMemo(
    () => categories.map((category) => ({ category, items: products.filter((p) => p.category === category.key) })).filter((g) => g.items.length),
    [categories, products]
  );
  const total = groups.reduce((s, g) => s + g.items.length, 0);

  useEffect(() => {
    const nodes = Object.values(sectionRefs.current).filter(Boolean);
    if (!nodes.length || !('IntersectionObserver' in window)) return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        const top = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (top) setActive(top.target.dataset.key);
      },
      { rootMargin: '-160px 0px -60% 0px' }
    );
    nodes.forEach((n) => observer.observe(n));
    return () => observer.disconnect();
  }, [groups]);

  const jump = (key) => {
    setMenuOpen(false);
    const node = sectionRefs.current[key];
    if (!node) return;
    window.scrollTo({ top: node.getBoundingClientRect().top + window.scrollY - 140, behavior: 'auto' });
    setActive(key);
  };

  // ?c=birthday opens the menu at that kind of cake (links from WhatsApp use it).
  const wanted = params.get('c');
  useEffect(() => {
    if (!wanted) return undefined;
    // After the pictures above it have their place, or the page would stop too early.
    const timer = setTimeout(() => jump(wanted), 250);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wanted, categories.length]);

  const quick = (patch) => setFilters((f) => ({ ...f, ...patch }));
  const count = countFilters(filters);

  return (
    <main className="container page" id="main">
      <Hero />
      {!q && <OffersRow />}
      {!q && <TypeCircles groups={allGroups} onPick={jump} />}
      {!q && <BestsellerRow />}

      <div className="filters" role="toolbar" aria-label="Filters" ref={resultsRef}>
        <button type="button" className={`chip ${count ? 'on' : ''}`} onClick={() => setSheet('sort')}>
          <SlidersHorizontal size={15} /> Filters
          {count > 0 && <b className="chip-count">{count}</b>}
        </button>
        <button type="button" className={`chip ${filters.eggless !== 'any' ? 'on' : ''}`} onClick={() => quick({ eggless: filters.eggless === 'any' ? 'available' : 'any' })}>
          <span className="egg-mark is-eggless">
            <i />
          </span>
          Eggless
          {filters.eggless !== 'any' && <X size={14} />}
        </button>
        <button type="button" className={`chip ${filters.bestseller ? 'on' : ''}`} onClick={() => quick({ bestseller: !filters.bestseller })}>
          Bestseller {filters.bestseller && <X size={14} />}
        </button>
        <button type="button" className={`chip ${filters.price === 'u500' ? 'on' : ''}`} onClick={() => quick({ price: filters.price === 'u500' ? 'any' : 'u500' })}>
          Under {money(500)} {filters.price === 'u500' && <X size={14} />}
        </button>
        {count > 0 && (
          <button type="button" className="chip chip-clear" onClick={() => setFilters(EMPTY_FILTERS)}>
            Clear all
          </button>
        )}
      </div>

      {(q || count > 0) && (
        <p className="results-line">
          {total} {total === 1 ? 'cake' : 'cakes'}
          {q ? ` for “${params.get('q')}”` : ''}
        </p>
      )}

      {total === 0 ? (
        <div className="empty">
          <h2>No cakes match that</h2>
          <p className="muted">Try another word or clear the filters.</p>
          {count > 0 && (
            <button type="button" className="btn btn-outline" onClick={() => setFilters(EMPTY_FILTERS)}>
              Clear filters
            </button>
          )}
        </div>
      ) : (
        <div className="menu-layout">
          <aside className="menu-side" aria-label="Menu">
            <h2>Menu</h2>
            <ul>
              {groups.map((g) => (
                <li key={g.category.key}>
                  <button type="button" className={active === g.category.key ? 'on' : ''} onClick={() => jump(g.category.key)}>
                    {g.category.name} <span>({g.items.length})</span>
                  </button>
                </li>
              ))}
            </ul>
          </aside>

          <div className="menu-main">
            {groups.map((g) => (
              <section
                key={g.category.key}
                className="menu-section"
                data-key={g.category.key}
                ref={(n) => {
                  sectionRefs.current[g.category.key] = n;
                }}
              >
                <header>
                  <h2>
                    {g.category.name} <span>({g.items.length})</span>
                  </h2>
                  {g.category.description && <p className="muted">{g.category.description}</p>}
                </header>
                {g.items.map((p) => (
                  <DishCard key={p.id} product={p} />
                ))}
              </section>
            ))}
          </div>
        </div>
      )}

      {groups.length > 1 && !heroSearchVisible && (
        <>
          <button type="button" className="menu-fab" onClick={() => setMenuOpen((v) => !v)} aria-expanded={menuOpen}>
            {menuOpen ? <X size={18} /> : <List size={18} />} Menu
          </button>
          {menuOpen && (
            <div className="menu-pop-wrap" onClick={() => setMenuOpen(false)}>
              <div className="menu-pop" onClick={(e) => e.stopPropagation()}>
                {groups.map((g) => (
                  <button type="button" key={g.category.key} onClick={() => jump(g.category.key)}>
                    <span>{g.category.name}</span>
                    <span>{g.items.length}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      <FilterSheet open={Boolean(sheet)} initialTab={sheet || 'sort'} filters={filters} categories={categories} onApply={setFilters} onClose={() => setSheet(null)} />
    </main>
  );
}
