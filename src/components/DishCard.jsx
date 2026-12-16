import { useStore } from '../context/StoreContext';
import { money, priceRange, sizeSummary } from '../lib/pricing';
import { AddControl, Bestseller, EggMark, Photo } from './Bits';

export default function DishCard({ product }) {
  const { openSheet, store } = useStore();
  const range = priceRange(product);
  const sizes = sizeSummary(product);
  const closed = store && !store.ordersOpen;

  return (
    <article className="dish">
      <div className="dish-info">
        <div className="dish-marks">
          <EggMark product={product} />
          {product.bestseller && <Bestseller />}
        </div>
        <h3>
          <button type="button" className="link-plain" onClick={() => openSheet(product)}>
            {product.name}
          </button>
        </h3>
        <p className="dish-price">
          {range.from !== range.to && <small>from </small>}
          <strong>{money(range.from)}</strong>
          {range.mrp > range.from && <s>{money(range.mrp)}</s>}
          {range.mrp > range.from && <em>{Math.round(((range.mrp - range.from) / range.mrp) * 100)}% off</em>}
        </p>
        {sizes && <p className="dish-sizes">{sizes}</p>}
        <div className="dish-tags">
          {product.egglessOnly ? <span>100% eggless</span> : product.egglessAvailable ? <span>Eggless available</span> : null}
          {product.tags.slice(0, 2).map((t) => (
            <span key={t}>{t}</span>
          ))}
        </div>
        {product.description && <p className="dish-desc">{product.description}</p>}
      </div>
      <div className="dish-media">
        <button type="button" className="dish-photo-btn" onClick={() => openSheet(product)} aria-label={`See ${product.name}`}>
          <Photo src={product.imageUrl} alt={product.name} className="dish-photo" />
        </button>
        <AddControl product={product} disabled={closed} />
      </div>
    </article>
  );
}
