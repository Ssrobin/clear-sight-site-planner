import { ownerHead } from "@/lib/owner-head";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { Fragment, useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { formatPrice } from "@/lib/catalog";
import { groupCustomers } from "@/lib/admin/customers";

export const Route = createFileRoute("/_authenticated/admin/customers")({
  head: () => ownerHead("Customers", "View Optoline customer order histories."),
  component: Customers,
});

function Customers() {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const { data: orders = [], isLoading } = useQuery({
    queryKey: ["admin-customers"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("orders")
        .select("id,order_number,tracking_code,customer_name,phone,email,city,address,items,total,status,payment_status,payment_method,created_at,user_id")
        .order("created_at", { ascending: false })
        .limit(1000);
      if (error) throw new Error(error.message);
      return data;
    },
  });
  const customers = useMemo(() => groupCustomers(orders), [orders]);
  const shown = customers.filter((c) => `${c.name} ${c.phone} ${c.city}`.toLowerCase().includes(q.toLowerCase()));

  return (
    <div>
      <h1 className="text-2xl font-bold md:text-3xl">Customers</h1>
      <p className="mt-1 text-muted-foreground">Who ordered what, and how much payment came in.</p>
      <div className="relative mt-5 max-w-sm">
        <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, phone, city" className="h-10 pl-9" />
      </div>
      <div className="mt-5 overflow-x-auto rounded-2xl border bg-card">
        <table className="w-full text-sm">
          <thead className="bg-secondary text-left text-xs uppercase text-muted-foreground">
            <tr><th className="p-3">Customer</th><th className="p-3">Orders</th><th className="p-3">Paid</th><th className="p-3">Pending</th><th className="p-3">Last order</th></tr>
          </thead>
          <tbody className="divide-y">
            {isLoading && <tr><td colSpan={5} className="p-6 text-center text-muted-foreground">Loading…</td></tr>}
            {!isLoading && shown.length === 0 && <tr><td colSpan={5} className="p-6 text-center text-muted-foreground">No customers yet.</td></tr>}
            {shown.map((c) => (
              <Fragment key={c.phone}>
                <tr className="cursor-pointer hover:bg-muted/40" onClick={() => setOpen(open === c.phone ? null : c.phone)}>
                  <td className="p-3">
                    <p className="font-semibold">{c.name} {c.hasAccount && <span className="ml-1 rounded-full bg-accent px-1.5 text-[10px] text-accent-foreground">account</span>}</p>
                    <p className="text-xs text-muted-foreground">{c.phone} · {c.city}{c.email ? ` · ${c.email}` : ""}</p>
                  </td>
                  <td className="p-3">{c.orderCount}</td>
                  <td className="p-3 font-semibold text-success">{formatPrice(c.paid)}</td>
                  <td className="p-3">{formatPrice(c.pending)}</td>
                  <td className="p-3 text-xs">{new Date(c.lastOrderAt).toLocaleDateString()}</td>
                </tr>
                {open === c.phone && (
                  <tr className="bg-muted/30">
                    <td colSpan={5} className="p-3">
                      <ul className="space-y-2">
                        {c.orders.map((o) => (
                          <li key={o.id} className="rounded-xl bg-card p-3">
                            <div className="flex flex-wrap justify-between gap-2">
                              <span className="font-medium">#{o.order_number} · {o.tracking_code} · {new Date(o.created_at).toLocaleString()}</span>
                              <span><span className="mr-2 rounded-full bg-secondary px-2 py-0.5 text-xs capitalize">{o.status}</span>{formatPrice(o.total)} · {o.payment_status === "paid" ? "paid" : "unpaid"}</span>
                            </div>
                            <p className="mt-1 text-xs text-muted-foreground">
                              {((o.items as { name: string; quantity: number; lens_type?: string; right_power?: string; left_power?: string }[]) ?? [])
                                .map((i) => `${i.name} × ${i.quantity}${i.lens_type && i.lens_type !== "none" ? ` (${i.lens_type.replace("_", " ")}${i.right_power ? `, R ${i.right_power} / L ${i.left_power}` : ""})` : ""}`)
                                .join(", ")}
                            </p>
                          </li>
                        ))}
                      </ul>
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
