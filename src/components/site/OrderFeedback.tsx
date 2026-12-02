import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Star } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";

/** Feedback box shown once an order is delivered. One feedback per order; the owner approves it before it shows on the site. */
export function OrderFeedback({ code, done }: { code: string; done: boolean }) {
  const qc = useQueryClient();
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const m = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc("submit_order_review", { _code: code, _rating: rating, _comment: comment });
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      toast.success("Thank you for your feedback!");
      qc.invalidateQueries({ queryKey: ["track"] });
      qc.invalidateQueries({ queryKey: ["my-orders"] });
    },
    onError: (e) => toast.error(e.message),
  });
  if (done || m.isSuccess) return <p className="rounded-2xl bg-secondary p-4 text-sm">Thanks — we received your feedback for this order.</p>;
  return (
    <form onSubmit={(e) => { e.preventDefault(); m.mutate(); }} className="space-y-3 rounded-2xl bg-secondary p-4">
      <p className="font-semibold">Your order was delivered. How did we do?</p>
      <div className="flex gap-1" role="radiogroup" aria-label="Rating">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" aria-label={`${n} stars`} onClick={() => setRating(n)}>
            <Star className={`h-7 w-7 ${n <= rating ? "fill-highlight text-highlight" : "text-muted-foreground"}`} />
          </button>
        ))}
      </div>
      <Textarea value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Tell us about your glasses and delivery…" maxLength={1000} required minLength={3} />
      <Button type="submit" variant="hero" disabled={m.isPending}>{m.isPending ? "Sending…" : "Send feedback"}</Button>
    </form>
  );
}
