import { expect, it } from "vitest";
import { whatsappOrderLink } from "./order-share";
it("shares order number, tracking and payment to a Pakistani WhatsApp number", () => {
  const link = whatsappOrderLink("03001234567", 42, "OPT-1234ABCD", 5400, "Cash on Delivery");
  expect(link).toContain("https://wa.me/923001234567");
  expect(decodeURIComponent(link ?? "")).toContain("Tracking ID: OPT-1234ABCD");
  expect(decodeURIComponent(link ?? "")).toContain("Total: Rs 5400");
});
it("does not link an invalid WhatsApp number", () => { expect(whatsappOrderLink("", 42, "OPT-1234ABCD", 5400, "cod")).toBeNull(); });