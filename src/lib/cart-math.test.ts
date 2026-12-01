import { describe, expect, it } from "vitest";
import { POWER_OPTIONS, cartSubtotal, cartTotal, clampQty, lensPrice, lineKey } from "./cart-math";

const line = (price: number, quantity: number) => ({ productId: String(price), name: "x", price, image: "", quantity });

describe("cart totals", () => {
  it("adds the delivery fee to the subtotal", () => {
    expect(cartTotal([line(4500, 1), line(2400, 2)], 250)).toBe(4500 + 4800 + 250);
  });
  it("charges no delivery on an empty cart", () => {
    expect(cartTotal([], 250)).toBe(0);
  });
  it("limits each item to between 1 and 10", () => {
    expect(clampQty(0)).toBe(1);
    expect(clampQty(25)).toBe(10);
    expect(cartSubtotal([line(1000, 25)])).toBe(10000);
  });
});

describe("lens options", () => {
  const prices = { blue_cut_price: 1500, photochromic_price: 2500 };
  it("blue cut adds its lens price", () => {
    expect(lensPrice("blue_cut", prices)).toBe(1500);
  });
  it("photochromic adds its lens price", () => {
    expect(lensPrice("photochromic", prices)).toBe(2500);
  });
  it("frame only and clear lenses add nothing", () => {
    expect(lensPrice("none", prices)).toBe(0);
    expect(lensPrice("clear", prices)).toBe(0);
  });
  it("same frame with different power is a separate cart line", () => {
    expect(lineKey({ productId: "a", lensType: "blue_cut", rightPower: "-1.25", leftPower: "-1.50" }))
      .not.toBe(lineKey({ productId: "a", lensType: "blue_cut", rightPower: "-1.00", leftPower: "-1.50" }));
  });
  it("power list runs from -10.00 to +6.00", () => {
    expect(POWER_OPTIONS[0]).toBe("-10.00");
    expect(POWER_OPTIONS.at(-1)).toBe("+6.00");
    expect(POWER_OPTIONS).toContain("0.00");
  });
});
