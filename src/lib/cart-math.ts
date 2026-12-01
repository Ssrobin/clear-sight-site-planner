export type LensType = "none" | "clear" | "blue_cut" | "photochromic";

export type CartLine = {
  key?: string;
  productId: string;
  name: string;
  /** Frame price + lens price, per piece */
  price: number;
  image: string;
  quantity: number;
  lensType?: LensType;
  rightPower?: string;
  leftPower?: string;
};

export const MAX_QTY = 10;

export const LENS_LABELS: Record<LensType, string> = {
  none: "Frame only",
  clear: "Clear lenses",
  blue_cut: "Blue cut lenses",
  photochromic: "Photochromic lenses",
};

export function lensPrice(type: LensType, prices: { blue_cut_price: number; photochromic_price: number }) {
  if (type === "blue_cut") return prices.blue_cut_price;
  if (type === "photochromic") return prices.photochromic_price;
  return 0;
}

export function lineKey(l: Pick<CartLine, "productId" | "lensType" | "rightPower" | "leftPower">) {
  return [l.productId, l.lensType ?? "none", l.rightPower ?? "", l.leftPower ?? ""].join("|");
}

export function clampQty(q: number) {
  if (!Number.isFinite(q)) return 1;
  return Math.max(1, Math.min(MAX_QTY, Math.round(q)));
}

export function cartSubtotal(lines: CartLine[]) {
  return lines.reduce((sum, l) => sum + l.price * clampQty(l.quantity), 0);
}

export function cartTotal(lines: CartLine[], deliveryFee: number) {
  if (lines.length === 0) return 0;
  return cartSubtotal(lines) + deliveryFee;
}

export function cartCount(lines: CartLine[]) {
  return lines.reduce((n, l) => n + clampQty(l.quantity), 0);
}

/** Eye power choices: -10.00 … +6.00 in 0.25 steps */
export const POWER_OPTIONS: string[] = (() => {
  const out: string[] = [];
  for (let v = -1000; v <= 600; v += 25) out.push(v === 0 ? "0.00" : `${v > 0 ? "+" : ""}${(v / 100).toFixed(2)}`);
  return out;
})();
