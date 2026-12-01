import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { OrderTimeline } from "@/components/site/OrderTimeline";
import { supabase } from "@/integrations/supabase/client";
import { formatPrice } from "@/lib/catalog";

export const Route = createFileRoute("/_authenticated/account")({
  head: () => ({
    meta: [
      { title: "My Orders — Optoline" },
      { name: "description", content: "See all your past Optoline orders and track them." },
      { property: "og:title", content: "My Orders — Optoline" },
      { property: "og:description", content: "Your Optoline order history." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Account,
});

function Account() {
  const { data = [], isLoading } = useQuery({
    queryKey: ["my-orders"],
    queryFn: async () => {
      const { data: u } = await supabase.auth.getUser();
      const { data, error } = await supabase.from("orders").select("id,order_number,tracking_code,total,status,created_at").eq("user_id", u.user?.id ?? "").order("created_at", { ascending: false });
      if (error) throw new Error(error.message);
      return data;
    },
  });
  return (
    <div className="container-page max-w-3xl py-14">
      <h1 className="text-3xl font-bold">My orders</h1>
      <div className="mt-6 space-y-4">
        {isLoading && <p className="text-muted-foreground">Loading…</p>}
        {!isLoading && data.length === 0 && <p className="rounded-2xl bg-secondary p-6 text-sm">No orders yet. <Link to="/shop" className="text-primary">Start shopping</Link></p>}
        {data.map((o) => (
          <div key={o.id} className="space-y-4 rounded-3xl border bg-card p-5">
            <div className="flex justify-between text-sm">
              <span className="font-semibold">#{o.order_number} · {o.tracking_code} · {new Date(o.created_at).toLocaleDateString()}</span>
              <span className="font-bold text-primary">{formatPrice(o.total)}</span>
            </div>
            <OrderTimeline status={o.status} />
          </div>
        ))}
      </div>
    </div>
  );
}
