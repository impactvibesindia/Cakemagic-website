// Same rules as the CRM (server/src/lib/storefront.js) so the cart shows the right numbers
// straight away. The CRM works the price out again when the order is placed.
import { ABOVE_KG, cakePrice, extraPerKg, kgLabel, sizeAt } from './cakeOptions';

export { kgLabel };

let currency = '₹';
export const setCurrency = (c) => {
  currency = c || '₹';
};

export function money(n) {
  const v = Number(n) || 0;
  return `${currency}${v.toLocaleString('en-IN', { maximumFractionDigits: v % 1 ? 2 : 0 })}`;
}

// The flavours, cake types, categories and shapes the bakery offers right now.
const NONE = { flavours: [], types: [], categories: [], shapes: [] };
let lists = NONE;
export const setCakeLists = (next) => {
  lists = next || NONE;
};
export const cakeLists = () => lists;

const byWeight = (p) => Boolean(p.cake?.weights.length);

// Lowest and highest price a customer could pay for one of this product.
export function priceRange(p) {
  if (byWeight(p)) {
    const { weights } = p.cake;
    const at = (kg) => cakePrice(p.cake, lists, { weightKg: kg });
    return { from: at(weights[0]), to: p.cake.above ? Infinity : at(weights[weights.length - 1]), mrp: sizeAt(p.cake, weights[0])?.mrp };
  }
  if (p.variants.length) {
    const prices = p.variants.map((v) => v.price);
    return { from: Math.min(...prices), to: Math.max(...prices), mrp: p.variants.find((v) => v.price === Math.min(...prices))?.mrp };
  }
  if (p.weights.length) return { from: p.price * p.weights[0], to: p.price * p.weights[p.weights.length - 1], mrp: null };
  return { from: p.price, to: p.price, mrp: p.mrp };
}

export function sizeSummary(p) {
  if (byWeight(p)) return `${kgLabel(p.cake.weights[0])} to ${p.cake.above ? `${ABOVE_KG} kg & above` : kgLabel(p.cake.weights[p.cake.weights.length - 1])}`;
  if (p.variants.length) return p.variants.map((v) => v.label).join(' · ');
  if (p.weights.length) return `${kgLabel(p.weights[0])} to ${kgLabel(p.weights[p.weights.length - 1])}`;
  return p.unit === 'box' ? 'Per box' : '';
}

// Price of one unit of a cart line.
export function unitPrice(p, line) {
  if (byWeight(p) && line.weightKg) return cakePrice(p.cake, lists, line);
  const price = menuPrice(p, line);
  if (!p.cake) return price;
  const kg = p.variants.find((v) => v.id === line.variantId)?.weightKg || 1;
  return Math.round((price + extraPerKg(p.cake, lists, line) * kg) * 100) / 100;
}

function menuPrice(p, { variantId, weightKg, eggless }) {
  const extra = eggless && !p.egglessOnly ? p.egglessExtra || 0 : 0;
  if (p.variants.length) {
    const v = p.variants.find((x) => x.id === variantId) || p.variants[0];
    return Math.round((v.price + (p.unit === 'kg' && v.weightKg ? extra * v.weightKg : extra)) * 100) / 100;
  }
  if (p.weights.length) return Math.round((p.price + extra) * (weightKg || p.weights[0]) * 100) / 100;
  return p.price + extra;
}

export function lineLabel(p, { variantId, weightKg }) {
  if (byWeight(p) && weightKg) return sizeAt(p.cake, weightKg)?.label || kgLabel(weightKg);
  if (p.variants.length) return (p.variants.find((x) => x.id === variantId) || p.variants[0]).label;
  if (p.weights.length) return kgLabel(weightKg || p.weights[0]);
  return '';
}

// A cart line in the words of an order line, to show what was picked.
export function lineItem(l) {
  const shape = lists.shapes.find((s) => s.key === l.shape)?.name;
  return {
    flavour: l.flavour,
    weight: l.label,
    eggless: l.eggless,
    cakeType: l.cakeType,
    cakeCategory: l.cakeCategory,
    shape: shape && (l.shapeNote ? `${shape} (${l.shapeNote})` : shape),
    designNote: l.designNote,
    messageOnCake: l.message,
  };
}

// Products that need a choice before they go in the cart.
export const needsChoice = (p) =>
  Boolean(p.cake) || p.variants.length > 1 || p.weights.length > 0 || p.flavours.length > 0 || (p.egglessAvailable && !p.egglessOnly);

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
