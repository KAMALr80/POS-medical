import type { Batch, Product } from "./types";
import { round2 } from "./format";

export interface CartLine {
  key: string;
  product: Product;
  batch: Batch;
  quantity: number;
  discount_percent: number;
}

/** Same maths as the Laravel SaleService: prices are GST-inclusive, GST is back-calculated. */
export function lineCalc(l: CartLine) {
  const gross = round2(l.batch.selling_price * l.quantity);
  const discount = round2((gross * l.discount_percent) / 100);
  const net = round2(gross - discount);
  const taxable = round2(net / (1 + l.product.gst_rate / 100));
  return { gross, discount, net, taxable, tax: round2(net - taxable) };
}

export function cartTotals(lines: CartLine[]) {
  const t = lines.reduce(
    (a, l) => {
      const c = lineCalc(l);
      a.gross += c.gross; a.discount += c.discount; a.net += c.net; a.taxable += c.taxable; a.tax += c.tax; a.items += l.quantity;
      return a;
    },
    { gross: 0, discount: 0, net: 0, taxable: 0, tax: 0, items: 0 },
  );
  const net = round2(t.net);
  const grand = Math.round(net);
  return {
    gross: round2(t.gross), discount: round2(t.discount), taxable: round2(t.taxable), tax: round2(t.tax),
    cgst: round2(t.tax / 2), sgst: round2(t.tax - round2(t.tax / 2)), net, grand, roundOff: round2(grand - net), items: t.items,
  };
}

/**
 * Adds qty of a product to the cart using FEFO: fills the earliest-expiring batch first and
 * spills over into the next batch when one runs out. Returns the new cart or an error message.
 */
export function addToCart(cart: CartLine[], product: Product, qty = 1, discount = 0): { cart: CartLine[]; error?: string } {
  const batches = [...(product.sellable_batches ?? [])].sort((a, b) => a.expiry_date.localeCompare(b.expiry_date));
  if (batches.length === 0) return { cart, error: `${product.name} is out of stock (no sellable, non-expired batch).` };

  const next = cart.map((l) => ({ ...l }));
  let remaining = qty;
  for (const b of batches) {
    if (remaining <= 0) break;
    const line = next.find((l) => l.batch.id === b.id);
    const inCart = line?.quantity ?? 0;
    const free = b.quantity - inCart;
    if (free <= 0) continue;
    const take = Math.min(free, remaining);
    if (line) line.quantity += take;
    else next.push({ key: `${product.id}-${b.id}`, product, batch: b, quantity: take, discount_percent: discount });
    remaining -= take;
  }
  if (remaining > 0) {
    const total = batches.reduce((s, b) => s + b.quantity, 0);
    return { cart: next, error: `Only ${total} ${product.unit}(s) of ${product.name} in stock.` };
  }
  return { cart: next };
}

/** Add qty of one specific batch (the pack the pharmacist is holding). */
export function addBatchToCart(cart: CartLine[], product: Product, batch: Batch, qty = 1, discount = 0): { cart: CartLine[]; error?: string } {
  const next = cart.map((l) => ({ ...l }));
  const line = next.find((l) => l.batch.id === batch.id);
  const inCart = line?.quantity ?? 0;
  if (inCart + qty > batch.quantity) {
    return { cart, error: `Only ${batch.quantity} ${product.unit}(s) left in batch ${batch.batch_no}.` };
  }
  if (line) line.quantity += qty;
  else next.push({ key: `${product.id}-${batch.id}`, product, batch, quantity: qty, discount_percent: discount });
  return { cart: next };
}

/** Sellable batches of a product, earliest expiry first. */
export const fefoBatches = (p: Product) => [...(p.sellable_batches ?? [])].sort((a, b) => a.expiry_date.localeCompare(b.expiry_date));
