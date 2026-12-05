import { createFileRoute, Link } from "@tanstack/react-router";
import { CheckCircle2, Copy, MessageCircle } from "lucide-react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { formatPrice, settingsQuery } from "@/lib/catalog";
import { useQuery } from "@tanstack/react-query";
import { whatsappOrderLink } from "@/lib/order-share";
import { toast } from "sonner";
import { useEffect } from "react";

export const Route = createFileRoute("/order-success")({
  validateSearch: z.object({
    id: z.string().uuid().optional(),
    order: z.coerce.number().optional(),
    total: z.coerce.number().optional(),
    method: z.string().optional(),
    code: z.string().optional(),
  }),
  head: () => ({
    meta: [
      { title: "Order Placed — Optoline" },
      { name: "description", content: "Thank you for your Optoline order." },
      { property: "og:title", content: "Order Placed — Optoline" },
      { property: "og:description", content: "Thank you for shopping with Optoline." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Success,
});

function Success() {
  const { id, order, total, method, code } = Route.useSearch();
  const { data } = useQuery(settingsQuery());
  useEffect(() => {
    if (!id || !code) return;
    void fetch("/api/public/order-notifications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId: id, trackingCode: code }),
    }).catch(() => {
      // Notifications are optional; the placed order and tracking page still work.
    });
  }, [id, code]);
  const label = method === "jazzcash" ? "JazzCash" : method === "easypaisa" ? "Easypaisa" : "Cash on Delivery";
  const whatsapp = order && code && total !== undefined ? whatsappOrderLink(data?.settings?.whatsapp ?? "", order, code, total, label) : null;
  return (
    <div className="container-page flex flex-col items-center py-24 text-center">
      <CheckCircle2 className="h-16 w-16 text-success" />
      <h1 className="mt-6 text-3xl font-bold md:text-4xl">Shukriya! Your order is placed.</h1>
      {order && <p className="mt-3 text-lg">Order number <strong>#{order}</strong></p>}
      {code && <p className="mt-2 rounded-2xl bg-accent px-5 py-3 text-lg">Tracking ID: <strong>{code}</strong></p>}
      <p className="mt-2 max-w-md text-muted-foreground">
        {total ? `Total ${formatPrice(total)} · ` : ""}{label}. We'll call you shortly to confirm and dispatch your order.
      </p>
      {code && <Button variant="ghost" className="mt-3" onClick={async () => { try { await navigator.clipboard.writeText(code); toast.success("Tracking ID copied"); } catch { toast.error("Could not copy tracking ID"); } }}><Copy /> Copy tracking ID</Button>}
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        {code && <Button asChild variant="outline" size="xl" className="rounded-full"><Link to="/track" search={{ code }}>Track order</Link></Button>}
        <Button asChild variant="hero" size="xl"><Link to="/shop">Continue shopping</Link></Button>
        {whatsapp && <Button asChild variant="outline" size="xl"><a href={whatsapp} target="_blank" rel="noopener noreferrer"><MessageCircle /> Confirm with owner on WhatsApp</a></Button>}
      </div>
    </div>
  );
}
