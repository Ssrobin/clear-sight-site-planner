import { ownerHead } from "@/lib/owner-head";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import { formatPrice, type LensOptionRow } from "@/lib/catalog";
import { lensCode } from "@/lib/cart-math";

export const Route = createFileRoute("/_authenticated/admin/lenses")({
  head: () => ownerHead("Lens Options", "Manage Optoline lens choices and prices."),
  component: LensesPage,
});

const KEY = ["admin-lens-options"];

function LensesPage() {
  const qc = useQueryClient();
  const { data = [], isLoading } = useQuery({
    queryKey: KEY,
    queryFn: async () => {
      const { data, error } = await supabase.from("lens_options").select("*").order("sort_order").order("created_at");
      if (error) throw new Error(error.message);
      return data;
    },
  });
  const refresh = () => {
    qc.invalidateQueries({ queryKey: KEY });
    qc.invalidateQueries({ queryKey: ["lens-options"] });
  };
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");
  const [price, setPrice] = useState(0);

  const add = useMutation({
    mutationFn: async () => {
      const code = lensCode(name);
      if (!code) throw new Error("Please type a lens name");
      const { error } = await supabase.from("lens_options").insert({ code, name: name.trim(), description: desc.trim(), price: Math.max(0, Math.round(price)), sort_order: data.length + 1 });
      if (error) throw new Error(error.code === "23505" ? "A lens with this name already exists" : error.message);
    },
    onSuccess: () => { toast.success("Lens option added"); setName(""); setDesc(""); setPrice(0); refresh(); },
    onError: (e) => toast.error(e.message),
  });

  return (
    <div className="max-w-3xl">
      <h1 className="text-2xl font-bold md:text-3xl">Lens options</h1>
      <p className="mt-1 text-muted-foreground">Customers pick one of these on the product page. The price is added on top of the frame price.</p>

      <form onSubmit={(e) => { e.preventDefault(); add.mutate(); }} className="mt-6 grid gap-3 rounded-2xl border bg-card p-5 sm:grid-cols-[1fr_1fr_120px_auto] sm:items-end">
        <label className="text-xs font-medium text-muted-foreground">Lens name<Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Anti-glare" required maxLength={60} className="mt-1" /></label>
        <label className="text-xs font-medium text-muted-foreground">Short note<Input value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="e.g. Less reflection" maxLength={80} className="mt-1" /></label>
        <label className="text-xs font-medium text-muted-foreground">Extra price (Rs)<Input type="number" min={0} value={price} onChange={(e) => setPrice(Number(e.target.value))} className="mt-1" /></label>
        <Button type="submit" variant="hero" disabled={add.isPending}><Plus /> Add</Button>
      </form>

      <div className="mt-6 space-y-3">
        {isLoading && <p className="text-muted-foreground">Loading…</p>}
        {data.map((o) => <LensRow key={o.id} o={o} onChanged={refresh} />)}
        {!isLoading && data.length === 0 && <p className="text-sm text-muted-foreground">No lens options yet — customers can only buy frames.</p>}
      </div>
    </div>
  );
}

function LensRow({ o, onChanged }: { o: LensOptionRow; onChanged: () => void }) {
  const [f, setF] = useState(o);
  useEffect(() => setF(o), [o]);
  const dirty = f.name !== o.name || f.description !== o.description || f.price !== o.price;
  const save = async (patch: Partial<LensOptionRow>) => {
    const { error } = await supabase.from("lens_options").update(patch).eq("id", o.id);
    if (error) toast.error(error.message); else { toast.success("Saved"); onChanged(); }
  };
  const remove = async () => {
    if (!confirm(`Delete "${o.name}"?`)) return;
    const { error } = await supabase.from("lens_options").delete().eq("id", o.id);
    if (error) toast.error(error.message); else { toast.success("Deleted"); onChanged(); }
  };
  return (
    <div className="grid gap-3 rounded-2xl border bg-card p-4 sm:grid-cols-[1fr_1fr_110px_auto] sm:items-center">
      <Input aria-label="Lens name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
      <Input aria-label="Short note" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
      <Input aria-label="Extra price" type="number" min={0} value={f.price} onChange={(e) => setF({ ...f, price: Number(e.target.value) })} />
      <div className="flex items-center gap-2">
        <label className="flex items-center gap-1.5 text-xs text-muted-foreground"><Switch checked={o.is_active} onCheckedChange={(v) => save({ is_active: v })} /> {o.is_active ? "Shown" : "Hidden"}</label>
        {dirty && <Button size="sm" variant="hero" onClick={() => save({ name: f.name.trim(), description: f.description.trim(), price: Math.max(0, Math.round(f.price)) })}>Save</Button>}
        <Button size="icon" variant="ghost" aria-label={`Delete ${o.name}`} onClick={remove}><Trash2 className="h-4 w-4" /></Button>
      </div>
      <p className="text-xs text-muted-foreground sm:col-span-4">Customer sees: {o.name} {o.price > 0 ? `+ ${formatPrice(o.price)}` : "(included)"}</p>
    </div>
  );
}
