export type OrderRow = {
  id: string; order_number: number; tracking_code: string; customer_name: string; phone: string; email: string | null;
  city: string; total: number; status: string; payment_status: string; created_at: string; user_id: string | null; items: unknown;
};

export type CustomerSummary = {
  phone: string; name: string; email: string | null; city: string; hasAccount: boolean;
  orderCount: number; paid: number; pending: number; lastOrderAt: string; orders: OrderRow[];
};

const normPhone = (p: string) => p.replace(/\D/g, "").replace(/^92/, "0");

/** Groups orders by phone number. "Paid" counts only orders marked payment received; cancelled orders are not pending. */
export function groupCustomers(orders: OrderRow[]): CustomerSummary[] {
  const map = new Map<string, CustomerSummary>();
  for (const o of orders) {
    const key = normPhone(o.phone);
    let c = map.get(key);
    if (!c) {
      c = { phone: o.phone, name: o.customer_name, email: o.email, city: o.city, hasAccount: false, orderCount: 0, paid: 0, pending: 0, lastOrderAt: o.created_at, orders: [] };
      map.set(key, c);
    }
    c.orders.push(o);
    c.orderCount += 1;
    if (o.user_id) c.hasAccount = true;
    if (!c.email && o.email) c.email = o.email;
    if (o.payment_status === "paid") c.paid += o.total;
    else if (o.status !== "cancelled") c.pending += o.total;
    if (o.created_at > c.lastOrderAt) c.lastOrderAt = o.created_at;
  }
  return [...map.values()].sort((a, b) => b.paid - a.paid || b.lastOrderAt.localeCompare(a.lastOrderAt));
}
