// Everything picked for a cake, each with its name: at checkout and on the order page.
// `item` is a line of an order; a cart line is turned into one by `lineItem` in lib/pricing.js.
export default function CakeSpecs({ item }) {
  const cake = Boolean(item.cakeType || item.cakeCategory || item.flavour);
  const rows = [
    ['Flavour', item.flavour],
    ['Weight', item.weight],
    ['Egg or eggless', item.eggless ? 'Eggless' : cake ? 'With egg' : ''],
    ['Cake type', item.cakeType],
    ['Category', item.cakeCategory],
    ['Shape', item.shape],
    ['Design', item.designNote, true],
    ['Message on the cake', item.messageOnCake && `“${item.messageOnCake}”`, true],
  ].filter(([, value]) => value);
  if (!rows.length) return null;
  return (
    <dl className="cake-specs">
      {rows.map(([label, value, wide]) => (
        <div key={label} className={wide ? 'wide' : undefined}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
