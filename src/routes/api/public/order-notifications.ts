import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { sendOrderConfirmations } from "@/lib/notifications/order-notifications.server";

const inputSchema = z.object({
  orderId: z.string().uuid(),
  trackingCode: z.string().trim().regex(/^OPT-[A-Z0-9]{8}$/),
});

export const Route = createFileRoute("/api/public/order-notifications")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const input = inputSchema.parse(await request.json());
          const results = await sendOrderConfirmations(input.orderId, input.trackingCode);
          return Response.json({ results });
        } catch (error) {
          console.warn("Order notification request rejected", error instanceof Error ? error.message : "invalid request");
          return Response.json({ error: "Invalid notification request" }, { status: 400 });
        }
      },
    },
  },
});
