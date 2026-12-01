import { describe, expect, it } from "vitest";
import { groupCustomers, type OrderRow } from "./customers";

const o = (p: Partial<OrderRow>): OrderRow => ({
  id: Math.random().toString(), order_number: 1, tracking_code: "OPT-X", customer_name: "Ali", phone: "0300 1234567", email: null,
  city: "Karachi", total: 1000, status: "new", payment_status: "pending", created_at: "2026-01-01", user_id: null, items: [], ...p,
});

describe("customer summary", () => {
  it("groups the same phone number written differently", () => {
    const c = groupCustomers([o({ phone: "0300 1234567" }), o({ phone: "+92 300 1234567" })]);
    expect(c).toHaveLength(1);
    expect(c[0]?.orderCount).toBe(2);
  });
  it("counts only orders marked paid as payment received", () => {
    const c = groupCustomers([o({ total: 3000, payment_status: "paid" }), o({ total: 2000 })]);
    expect(c[0]?.paid).toBe(3000);
    expect(c[0]?.pending).toBe(2000);
  });
  it("does not count cancelled unpaid orders as pending", () => {
    const c = groupCustomers([o({ total: 2000, status: "cancelled" })]);
    expect(c[0]?.pending).toBe(0);
  });
});
