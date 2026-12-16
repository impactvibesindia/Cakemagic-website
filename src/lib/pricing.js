// Same rules as the CRM (server/src/lib/storefront.js) so the cart shows the right numbers
// straight away. The CRM works the price out again when the order is placed.

let currency = '₹';
export const setCurrency = (c) => {
  currency = c || '₹';
};

export function money(n) {
  const v = Number(n) || 0;
  return `${currency}${v.toLocaleString('en-IN', { maximumFractionDigits: v % 1 ? 2 : 0 })}`;
}

export const kgLabel = (kg) => (kg < 1 ? `${Math.round(kg * 1000)} g` : `${kg} kg`);

// Lowest and highest price a customer could pay for one of this product.
export function priceRange(p) {
  if (p.variants.length) {
    const prices = p.variants.map((v) => v.price);
    return { from: Math.min(...prices), to: Math.max(...prices), mrp: p.variants.find((v) => v.price === Math.min(...prices))?.mrp };
  }
  if (p.weights.length) return { from: p.price * p.weights[0], to: p.price * p.weights[p.weights.length - 1], mrp: null };
  return { from: p.price, to: p.price, mrp: p.mrp };
}

export function sizeSummary(p) {
  if (p.variants.length) return p.variants.map((v) => v.label).join(' · ');
  if (p.weights.length) return `${kgLabel(p.weights[0])} to ${kgLabel(p.weights[p.weights.length - 1])}`;
  return p.unit === 'box' ? 'Per box' : '';
}

// Price of one unit of a cart line.
export function unitPrice(p, { variantId, weightKg, eggless }) {
  const extra = eggless && !p.egglessOnly ? p.egglessExtra || 0 : 0;
  if (p.variants.length) {
    const v = p.variants.find((x) => x.id === variantId) || p.variants[0];
    return Math.round((v.price + (p.unit === 'kg' && v.weightKg ? extra * v.weightKg : extra)) * 100) / 100;
  }
  if (p.weights.length) return Math.round((p.price + extra) * (weightKg || p.weights[0]) * 100) / 100;
  return p.price + extra;
}

export function lineLabel(p, { variantId, weightKg }) {
  if (p.variants.length) return (p.variants.find((x) => x.id === variantId) || p.variants[0]).label;
  if (p.weights.length) return kgLabel(weightKg || p.weights[0]);
  return '';
}

// Products that need a choice before they go in the cart.
export const needsChoice = (p) =>
  p.variants.length > 1 || p.weights.length > 0 || p.flavours.length > 0 || (p.egglessAvailable && !p.egglessOnly);

export function offerText(o) {
  if (o.kind === 'percent') return `${o.value}% OFF${o.maxDiscount ? ` up to ${money(o.maxDiscount)}` : ''}`;
  if (o.kind === 'flat') return `${money(o.value)} OFF`;
  return 'FREE DELIVERY';
}

export function offerCondition(o) {
  const parts = [];
  if (o.minOrder) parts.push(`above ${money(o.minOrder)}`);
  if (o.endsAt) parts.push(`till ${new Date(o.endsAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`);
  return parts.join(' · ');
}

export function discountFor(offer, subtotal) {
  if (!offer || subtotal < (offer.minOrder || 0)) return { discount: 0, freeDelivery: false };
  if (offer.kind === 'free-delivery') return { discount: 0, freeDelivery: true };
  let d = offer.kind === 'percent' ? (subtotal * offer.value) / 100 : offer.value;
  if (offer.maxDiscount) d = Math.min(d, offer.maxDiscount);
  return { discount: Math.round(Math.min(d, subtotal) * 100) / 100, freeDelivery: false };
}

export function deliveryFee(store, subtotal, fulfilment, freeDelivery) {
  if (fulfilment !== 'delivery' || freeDelivery) return 0;
  if (store.freeDeliveryAbove && subtotal >= store.freeDeliveryAbove) return 0;
  return store.deliveryFee || 0;
}
