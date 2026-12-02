/** "none" (frame only) or the code of an admin-managed lens option */
export type LensType = string;

export type LensOption = { code: string; name: string; price: number };

export type CartLine = {
  key?: string;
  productId: string;
  name: string;
  /** Frame price + lens price, per piece */
  price: number;
  image: string;
  quantity: number;
  lensType?: LensType;
  lensName?: string;
  rightPower?: string;
  leftPower?: string;
};

export const MAX_QTY = 10;

export function lensPrice(code: LensType, options: LensOption[]) {
  if (code === "none") return 0;
  return options.find((o) => o.code === code)?.price ?? 0;
}

export function lensLabel(code: LensType | undefined, options: LensOption[], fallback?: string) {
  if (!code || code === "none") return "Frame only";
  return options.find((o) => o.code === code)?.name ?? fallback ?? code;
}

/** Turn an admin-typed lens name into a stable code, e.g. "Anti Glare Plus" -> "anti_glare_plus" */
export function lensCode(name: string) {
  return name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 40);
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
