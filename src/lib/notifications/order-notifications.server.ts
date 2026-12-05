import { z } from "zod";
import { backendPublicClient } from "@/lib/backend-public.server";

const orderSchema = z.object({
  order_id: z.string().uuid(),
  order_number: z.number().int(),
  tracking_code: z.string(),
  customer_name: z.string(),
  phone: z.string(),
  email: z.string().nullable(),
  total: z.number(),
  payment_method: z.string(),
  items: z.array(z.object({
    name: z.string(),
    quantity: z.number(),
    lens_name: z.string().optional(),
    right_power: z.string().optional(),
    left_power: z.string().optional(),
  }).passthrough()),
});
type Order = z.infer<typeof orderSchema>;
type Channel = "whatsapp" | "email";

function escapeHtml(value: unknown) {
  return String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" })[char] ?? char);
}

function recipientDigits(phone: string) {
  let digits = phone.replace(/\D/g, "");
  if (digits.startsWith("0")) digits = `92${digits.slice(1)}`;
  return /^\d{10,15}$/.test(digits) ? digits : null;
}

function paymentLabel(method: string) {
  return method === "jazzcash" ? "JazzCash" : method === "easypaisa" ? "Easypaisa" : "Cash on Delivery";
}

async function providerError(response: Response, provider: string) {
  const body = await response.text();
  console.error(`${provider} order notification failed [${response.status}]: ${body}`);
  return `${provider} request failed (${response.status})`;
}

async function sendWhatsApp(order: Order) {
  const token = process.env["WHATSAPP_ACCESS_TOKEN"];
  const phoneNumberId = process.env["WHATSAPP_PHONE_NUMBER_ID"];
  const template = process.env["WHATSAPP_ORDER_TEMPLATE_NAME"];
  const to = recipientDigits(order.phone);
  if (!token || !phoneNumberId || !template || !to) throw new Error("WhatsApp sender, template or recipient is not configured");
  const version = process.env["WHATSAPP_API_VERSION"] || "v25.0";
  const response = await fetch(`https://graph.facebook.com/${version}/${encodeURIComponent(phoneNumberId)}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to,
      type: "template",
      template: {
        name: template,
        language: { code: process.env["WHATSAPP_TEMPLATE_LANGUAGE"] || "en_US" },
        components: [{
          type: "body",
          parameters: [
            { type: "text", text: String(order.order_number) },
            { type: "text", text: order.tracking_code },
            { type: "text", text: `Rs ${order.total}` },
          ],
        }],
      },
    }),
  });
  if (!response.ok) throw new Error(await providerError(response, "Meta WhatsApp"));
}

async function sendEmail(order: Order) {
  const apiKey = process.env["RESEND_API_KEY"];
  const from = process.env["RESEND_FROM_EMAIL"];
  if (!apiKey || !from || !order.email) throw new Error("Resend sender or customer email is not configured");
  const rows = order.items.map((item) => `<tr><td style="padding:8px;border-bottom:1px solid #e5e7eb">${escapeHtml(item.name)} × ${item.quantity}${item.lens_name ? `<br><small>${escapeHtml(item.lens_name)}</small>` : ""}</td></tr>`).join("");
  const html = `<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#172554"><h1>Optoline order received</h1><p>Assalam-o-Alaikum ${escapeHtml(order.customer_name)}, your order <strong>#${order.order_number}</strong> has been received.</p><p style="padding:12px;background:#eff6ff;border-radius:8px">Tracking ID: <strong>${escapeHtml(order.tracking_code)}</strong></p><table style="width:100%;border-collapse:collapse">${rows}</table><p><strong>Total: Rs ${order.total}</strong><br>Payment: ${paymentLabel(order.payment_method)}</p><p>You can track your order on the Optoline website using your tracking ID.</p></div>`;
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from,
      to: [order.email],
      subject: `Optoline order #${order.order_number} received`,
      html,
      ...(process.env["RESEND_REPLY_TO"] ? { reply_to: process.env["RESEND_REPLY_TO"] } : {}),
    }),
  });
  if (!response.ok) throw new Error(await providerError(response, "Resend"));
}

async function finish(orderId: string, trackingCode: string, channel: Channel, success: boolean, error = "") {
  const { error: writeError } = await backendPublicClient().rpc("complete_order_notification", {
    _order_id: orderId,
    _tracking_code: trackingCode,
    _channel: channel,
    _success: success,
    _error: error,
  });
  if (writeError) console.error(`Could not record ${channel} notification result: ${writeError.message}`);
}

async function deliver(orderId: string, trackingCode: string, channel: Channel) {
  const configured = channel === "whatsapp"
    ? Boolean(process.env["WHATSAPP_ACCESS_TOKEN"] && process.env["WHATSAPP_PHONE_NUMBER_ID"] && process.env["WHATSAPP_ORDER_TEMPLATE_NAME"])
    : Boolean(process.env["RESEND_API_KEY"] && process.env["RESEND_FROM_EMAIL"]);
  if (!configured) return { channel, status: "not_configured" };
  const { data, error } = await backendPublicClient().rpc("claim_order_notification", {
    _order_id: orderId,
    _tracking_code: trackingCode,
    _channel: channel,
  });
  if (error) return { channel, status: "error" };
  if (!data) return { channel, status: "already_processed" };
  const order = orderSchema.parse(data);
  if (channel === "email" && !order.email) {
    await finish(orderId, trackingCode, channel, false, "Customer did not provide an email");
    return { channel, status: "no_recipient" };
  }
  try {
    if (channel === "whatsapp") await sendWhatsApp(order);
    else await sendEmail(order);
    await finish(orderId, trackingCode, channel, true);
    return { channel, status: "sent" };
  } catch (error) {
    await finish(orderId, trackingCode, channel, false, error instanceof Error ? error.message : "Delivery failed");
    return { channel, status: "failed" };
  }
}

export async function sendOrderConfirmations(orderId: string, trackingCode: string) {
  return Promise.all([
    deliver(orderId, trackingCode, "whatsapp"),
    deliver(orderId, trackingCode, "email"),
  ]);
}
