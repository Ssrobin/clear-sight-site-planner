export const ORDER_STEPS = [
  { v: "new", label: "Order placed" },
  { v: "confirmed", label: "Confirmed" },
  { v: "shipped", label: "On the way" },
  { v: "delivered", label: "Delivered" },
] as const;

export function stepIndex(status: string) {
  return ORDER_STEPS.findIndex((s) => s.v === status);
}
