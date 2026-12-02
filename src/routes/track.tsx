import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { PackageSearch } from "lucide-react";
import { useState } from "react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { OrderTimeline } from "@/components/site/OrderTimeline";
import { supabase } from "@/integrations/supabase/client";
import { formatPrice } from "@/lib/catalog";
import { OrderFeedback } from "@/components/site/OrderFeedback";

export const Route = createFileRoute("/track")({
  validateSearch: z.object({ code: z.string().optional() }),
  head: () => ({
    meta: [
      { title: "Track Your Order — Optoline" },
      { name: "description", content: "Enter your Optoline tracking ID to see where your glasses are." },
      { property: "og:title", content: "Track Your Order — Optoline" },
      { property: "og:description", content: "See your Optoline order status with your tracking ID." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: TrackPage,
});

type Tracked = {
  order_number: number; tracking_code: string; status: string; payment_status: string; payment_method: string; total: number;
  city: string; created_at: string; status_updated_at: string; items: { name: string; quantity: number; lens_type?: string; lens_name?: string }[]; has_review?: boolean;
};

function TrackPage() {
  const { code } = Route.useSearch();
  const navigate = useNavigate();
  const [input, setInput] = useState(code ?? "");
  const { data, isFetching } = useQuery({
    queryKey: ["track", code],
    enabled: !!code,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("track_order", { _code: code! });
      if (error) throw new Error(error.message);
      return (data as Tracked | null) ?? null;
    },
  });

  return (
    <div className="container-page max-w-2xl py-14">
      <PackageSearch className="h-10 w-10 text-primary" />
      <h1 className="mt-4 text-3xl font-bold md:text-4xl">Track your order</h1>
      <p className="mt-2 text-muted-foreground">Enter the tracking ID you got after placing your order (e.g. OPT-1A2B3C4D).</p>
      <form
        onSubmit={(e) => { e.preventDefault(); navigate({ to: "/track", search: { code: input.trim().toUpperCase() } }); }}
        className="mt-6 flex gap-2"
      >
        <Input value={input} onChange={(e) => setInput(e.target.value)} placeholder="OPT-XXXXXXXX" className="h-12 uppercase" maxLength={20} required />
        <Button type="submit" variant="hero" size="xl">Track</Button>
      </form>

      {isFetching && <p className="mt-8 text-muted-foreground">Searching…</p>}
      {code && !isFetching && data === null && <p className="mt-8 rounded-2xl bg-secondary p-5 text-sm">No order found with this tracking ID. Please check and try again.</p>}
      {data && (
        <div className="mt-8 space-y-6 rounded-3xl border bg-card p-6">
          <div className="flex flex-wrap justify-between gap-2">
            <div>
              <p className="font-display text-lg font-semibold">Order #{data.order_number}</p>
              <p className="text-sm text-muted-foreground">{data.tracking_code} · placed {new Date(data.created_at).toLocaleDateString()}</p>
            </div>
            <div className="text-right">
              <p className="font-display text-lg font-bold text-primary">{formatPrice(data.total)}</p>
              <p className="text-xs text-muted-foreground">{data.payment_status === "paid" ? "Payment received" : data.payment_method === "cod" ? "Pay on delivery" : "Payment being checked"}</p>
            </div>
          </div>
          <OrderTimeline status={data.status} />
          <p className="text-xs text-muted-foreground">Last update: {new Date(data.status_updated_at).toLocaleString()} · Delivering to {data.city}</p>
          <ul className="border-t pt-4 text-sm">
            {data.items.map((i, k) => (
              <li key={k}>{i.name} × {i.quantity}{i.lens_type && i.lens_type !== "none" ? ` · ${i.lens_name ?? i.lens_type.replace(/_/g, " ")}` : ""}</li>
            ))}
          </ul>
          {data.status === "delivered" && <OrderFeedback code={data.tracking_code} done={!!data.has_review} />}
        </div>
      )}
    </div>
  );
}
