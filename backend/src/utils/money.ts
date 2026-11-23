export interface LineItemInput {
  description?: unknown;
  quantity?: unknown;
  unitPrice?: unknown;
}

export interface Totals {
  items: Array<{ description: string; quantity: number; unitPrice: number; amount: number }>;
  subtotal: number;
  taxPercent: number;
  taxAmount: number;
  discount: number;
  totalAmount: number;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Server-side authoritative maths for quotations & invoices. Never trust client totals. */
export function computeTotals(rawItems: unknown, rawTax: unknown = 18, rawDiscount: unknown = 0): Totals {
  const list = Array.isArray(rawItems) ? (rawItems as LineItemInput[]) : [];
  const items = list
    .map((i) => {
      const quantity = Number(i?.quantity);
      const unitPrice = Number(i?.unitPrice);
      const description = String(i?.description ?? '').trim();
      return { description, quantity, unitPrice };
    })
    .filter((i) => i.description && Number.isFinite(i.quantity) && i.quantity > 0 && Number.isFinite(i.unitPrice) && i.unitPrice >= 0)
    .map((i) => ({ ...i, amount: round2(i.quantity * i.unitPrice) }));

  const subtotal = round2(items.reduce((s, i) => s + i.amount, 0));
  let taxPercent = Number(rawTax);
  if (!Number.isFinite(taxPercent) || taxPercent < 0) taxPercent = 0;
  if (taxPercent > 100) taxPercent = 100;
  let discount = Number(rawDiscount);
  if (!Number.isFinite(discount) || discount < 0) discount = 0;
  if (discount > subtotal) discount = subtotal;
  const taxAmount = round2(((subtotal - discount) * taxPercent) / 100);
  const totalAmount = round2(subtotal - discount + taxAmount);
  return { items, subtotal, taxPercent, taxAmount, discount, totalAmount };
}
