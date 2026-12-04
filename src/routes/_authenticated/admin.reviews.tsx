import { ownerHead } from "@/lib/owner-head";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, EyeOff, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Stars } from "@/components/site/Reviews";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/admin/reviews")({
  head: () => ownerHead("Customer Feedback", "Manage Optoline customer feedback."),
  component: ReviewsAdmin,
});

function ReviewsAdmin() {
  const qc = useQueryClient();
  const { data = [], isLoading } = useQuery({
    queryKey: ["admin-reviews"],
    queryFn: async () => {
      const { data, error } = await supabase.from("reviews").select("*, products(name)").order("created_at", { ascending: false }).limit(300);
      if (error) throw new Error(error.message);
      return data;
    },
  });
  const refresh = () => { qc.invalidateQueries({ queryKey: ["admin-reviews"] }); qc.invalidateQueries({ queryKey: ["reviews"] }); };
  const setApproved = async (id: string, v: boolean) => {
    const { error } = await supabase.from("reviews").update({ is_approved: v }).eq("id", id);
    if (error) { toast.error("Update failed"); return; }
    toast.success(v ? "Feedback now shows on the website" : "Feedback hidden");
    refresh();
  };
  const del = async (id: string) => {
    if (!confirm("Delete this feedback?")) return;
    const { error } = await supabase.from("reviews").delete().eq("id", id);
    if (error) { toast.error("Delete failed"); return; }
    refresh();
  };
  return (
    <div>
      <h1 className="text-2xl font-bold md:text-3xl">Customer feedback</h1>
      <p className="mt-1 text-muted-foreground">Approve feedback to show it on the website.</p>
      <div className="mt-6 space-y-3">
        {isLoading && <p className="text-muted-foreground">Loading…</p>}
        {!isLoading && data.length === 0 && <p className="rounded-2xl border border-dashed p-10 text-center text-muted-foreground">No feedback yet.</p>}
        {data.map((r) => (
          <div key={r.id} className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border bg-card p-5">
            <div className="max-w-2xl">
              <div className="flex items-center gap-3">
                <Stars value={r.rating} />
                <span className={`rounded-full px-2 py-0.5 text-xs ${r.is_approved ? "bg-accent text-accent-foreground" : "bg-highlight text-highlight-foreground"}`}>{r.is_approved ? "Live" : "Waiting"}</span>
              </div>
              <p className="mt-2 text-sm">{r.comment}</p>
              <p className="mt-2 text-xs text-muted-foreground">
                {r.name}{r.city ? ` · ${r.city}` : ""} · {new Date(r.created_at).toLocaleDateString()}
                {r.products?.name ? ` · on ${r.products.name}` : ""}
              </p>
            </div>
            <div className="flex gap-2">
              {r.is_approved
                ? <Button size="sm" variant="outline" onClick={() => setApproved(r.id, false)}><EyeOff /> Hide</Button>
                : <Button size="sm" variant="hero" onClick={() => setApproved(r.id, true)}><Check /> Approve</Button>}
              <Button size="sm" variant="ghost" onClick={() => del(r.id)}><Trash2 /></Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
