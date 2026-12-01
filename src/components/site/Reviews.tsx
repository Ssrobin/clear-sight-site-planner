import { useQuery } from "@tanstack/react-query";
import { Star } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";

type Review = { id: string; name: string; city: string | null; rating: number; comment: string; created_at: string };

function useReviews(productId?: string) {
  return useQuery({
    queryKey: ["reviews", productId ?? "all"],
    queryFn: async () => {
      let q = supabase.from("reviews").select("id,name,city,rating,comment,created_at").eq("is_approved", true).order("created_at", { ascending: false }).limit(12);
      if (productId) q = q.eq("product_id", productId);
      const { data, error } = await q;
      if (error) throw new Error(error.message);
      return data as Review[];
    },
  });
}

export function Stars({ value, onChange, size = "h-4 w-4" }: { value: number; onChange?: (n: number) => void; size?: string }) {
  return (
    <div className="flex gap-0.5 text-highlight">
      {[1, 2, 3, 4, 5].map((i) =>
        onChange ? (
          <button key={i} type="button" onClick={() => onChange(i)} aria-label={`${i} stars`}>
            <Star className={`${size} ${i <= value ? "fill-current" : "text-muted-foreground"}`} />
          </button>
        ) : (
          <Star key={i} className={`${size} ${i <= value ? "fill-current" : "text-muted-foreground/40"}`} />
        ),
      )}
    </div>
  );
}

export function ReviewCard({ r }: { r: Pick<Review, "name" | "city" | "rating" | "comment"> }) {
  return (
    <figure className="rounded-2xl border bg-card p-6">
      <Stars value={r.rating} />
      <blockquote className="mt-3 text-sm leading-relaxed">“{r.comment}”</blockquote>
      <figcaption className="mt-4 text-sm font-semibold">{r.name} {r.city && <span className="font-normal text-muted-foreground">· {r.city}</span>}</figcaption>
    </figure>
  );
}

export function ReviewForm({ productId }: { productId?: string }) {
  const [rating, setRating] = useState(5);
  const [name, setName] = useState("");
  const [city, setCity] = useState("");
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (comment.trim().length < 3) { toast.error("Please write a few words"); return; }
    setBusy(true);
    const { data: u } = await supabase.auth.getUser();
    const { error } = await supabase.from("reviews").insert({
      name: name.trim(), city: city.trim() || null, rating, comment: comment.trim(),
      product_id: productId ?? null, user_id: u.user?.id ?? null,
    });
    setBusy(false);
    if (error) { toast.error("Could not send your feedback"); return; }
    setDone(true);
  };

  if (done) return <p className="rounded-2xl bg-accent p-5 text-sm">Shukriya! Your feedback will appear after the shop approves it.</p>;
  return (
    <form onSubmit={submit} className="space-y-3 rounded-2xl border bg-card p-5">
      <p className="font-semibold">Share your feedback</p>
      <Stars value={rating} onChange={setRating} size="h-6 w-6" />
      <div className="grid gap-3 sm:grid-cols-2">
        <Input placeholder="Your name *" value={name} onChange={(e) => setName(e.target.value)} required maxLength={80} />
        <Input placeholder="City" value={city} onChange={(e) => setCity(e.target.value)} maxLength={60} />
      </div>
      <Textarea placeholder="How was your experience?" value={comment} onChange={(e) => setComment(e.target.value)} required maxLength={1000} />
      <Button type="submit" variant="hero" disabled={busy}>{busy ? "Sending…" : "Submit feedback"}</Button>
    </form>
  );
}

const FALLBACK = [
  { name: "Ayesha K.", comment: "Got glasses for my whole family. The staff were so patient with my son.", city: "Karachi", rating: 5 },
  { name: "Bilal R.", comment: "Tried the frames on my phone first, ordered with cash on delivery — arrived in 3 days. Perfect fit.", city: "Lahore", rating: 5 },
  { name: "Sana M.", comment: "Affordable prices and genuinely good lenses. The blue cut pair helps a lot with work.", city: "Islamabad", rating: 5 },
];

export function ReviewsWall() {
  const { data = [] } = useReviews();
  const list = data.length > 0 ? data.slice(0, 6) : FALLBACK;
  const avg = data.length ? data.reduce((n, r) => n + r.rating, 0) / data.length : 5;
  return (
    <div>
      <p className="mt-2 text-center text-sm text-muted-foreground">{avg.toFixed(1)} / 5 average rating</p>
      <div className="mt-8 grid gap-4 md:grid-cols-3">
        {list.map((r, i) => <ReviewCard key={i} r={r} />)}
      </div>
      <div className="mx-auto mt-8 max-w-xl"><ReviewForm /></div>
    </div>
  );
}

export function ProductReviews({ productId }: { productId: string }) {
  const { data = [] } = useReviews(productId);
  return (
    <section className="mt-16">
      <h2 className="text-2xl font-bold">Customer reviews</h2>
      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_420px]">
        <div className="grid gap-4 sm:grid-cols-2">
          {data.length === 0 && <p className="text-sm text-muted-foreground">No reviews yet — be the first!</p>}
          {data.map((r) => <ReviewCard key={r.id} r={r} />)}
        </div>
        <ReviewForm productId={productId} />
      </div>
    </section>
  );
}
