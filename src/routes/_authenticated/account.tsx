import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { OrderFeedback } from "@/components/site/OrderFeedback";
import { OrderTimeline } from "@/components/site/OrderTimeline";
import { supabase } from "@/integrations/supabase/client";
import { formatPrice } from "@/lib/catalog";

export const Route = createFileRoute("/_authenticated/account")({
  head: () => ({
    meta: [
      { title: "My Account — Optoline" },
      { name: "description", content: "See all your past Optoline orders and track them." },
      { property: "og:title", content: "My Account — Optoline" },
      { property: "og:description", content: "Your Optoline order history." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Account,
});

type Item = { name: string; quantity: number; price: number; lens_type?: string; lens_name?: string; right_power?: string; left_power?: string };

function Account() {
  const { user } = Route.useRouteContext();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const meta = user.user_metadata as { full_name?: string };
  const { data = [], isLoading } = useQuery({
    queryKey: ["my-orders", user.id],
    queryFn: async () => {
      const { data, error } = await supabase.from("orders").select("id,order_number,tracking_code,total,status,payment_status,payment_method,created_at,items").eq("user_id", user.id).order("created_at", { ascending: false });
      if (error) throw new Error(error.message);
      const { data: reviews } = await supabase.from("reviews").select("order_id").eq("user_id", user.id);
      const reviewed = new Set((reviews ?? []).map((r) => r.order_id));
      return data.map((o) => ({ ...o, items: (o.items as unknown as Item[]) ?? [], reviewed: reviewed.has(o.id) }));
    },
  });
  const spent = data.filter((o) => o.status !== "cancelled").reduce((n, o) => n + o.total, 0);

  const signOut = async () => {
    await supabase.auth.signOut();
    qc.clear();
    navigate({ to: "/", replace: true });
  };

  return (
    <div className="container-page max-w-3xl py-14">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-4">
        <div className="min-w-0">
          <h1 className="truncate text-3xl font-bold">Hi{meta.full_name ? `, ${meta.full_name}` : ""}</h1>
          <p className="truncate text-sm text-muted-foreground">{user.email}</p>
        </div>
        <Button variant="outline" size="sm" className="shrink-0 rounded-full" onClick={signOut}><LogOut /> Sign out</Button>
      </div>
      <div className="mt-6 grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-secondary p-4"><p className="text-xs text-muted-foreground">Orders</p><p className="text-2xl font-bold">{data.length}</p></div>
        <div className="rounded-2xl bg-secondary p-4"><p className="text-xs text-muted-foreground">Total spent</p><p className="text-2xl font-bold">{formatPrice(spent)}</p></div>
      </div>
      <h2 className="mt-10 text-xl font-semibold">My orders</h2>
      <div className="mt-4 space-y-4">
        {isLoading && <p className="text-muted-foreground">Loading…</p>}
        {!isLoading && data.length === 0 && <p className="rounded-2xl bg-secondary p-6 text-sm">No orders yet. <Link to="/shop" className="text-primary">Start shopping</Link></p>}
        {data.map((o) => (
          <div key={o.id} className="space-y-4 rounded-3xl border bg-card p-5">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 text-sm">
              <span className="min-w-0 font-semibold">#{o.order_number} · {o.tracking_code} · {new Date(o.created_at).toLocaleDateString()}</span>
              <span className="font-bold text-primary">{formatPrice(o.total)}</span>
            </div>
            <ul className="text-sm text-muted-foreground">
              {o.items.map((i, k) => (
                <li key={k}>{i.name} × {i.quantity}{i.lens_type && i.lens_type !== "none" ? ` · ${i.lens_name ?? i.lens_type} (R ${i.right_power} / L ${i.left_power})` : ""}</li>
              ))}
            </ul>
            <p className="text-xs text-muted-foreground">{o.payment_status === "paid" ? "Payment received" : o.payment_method === "cod" ? "Pay on delivery" : "Payment being checked"}</p>
            <OrderTimeline status={o.status} />
            {o.status === "delivered" && <OrderFeedback code={o.tracking_code} done={o.reviewed} />}
          </div>
        ))}
      </div>
    </div>
  );
}
