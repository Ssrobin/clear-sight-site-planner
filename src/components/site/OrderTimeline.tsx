import { Check, X } from "lucide-react";
import { ORDER_STEPS, stepIndex } from "@/lib/order-status";

export function OrderTimeline({ status }: { status: string }) {
  if (status === "cancelled") {
    return <p className="flex items-center gap-2 rounded-xl bg-destructive/10 p-3 text-sm font-medium text-destructive"><X className="h-4 w-4" /> This order was cancelled</p>;
  }
  const at = stepIndex(status);
  return (
    <ol className="grid grid-cols-4 gap-2">
      {ORDER_STEPS.map((s, i) => {
        const done = i <= at;
        return (
          <li key={s.v} className="flex flex-col items-center text-center">
            <span className={`flex h-9 w-9 items-center justify-center rounded-full border-2 ${done ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-muted-foreground"}`}>
              {done ? <Check className="h-4 w-4" /> : i + 1}
            </span>
            <span className={`mt-2 text-xs ${i === at ? "font-semibold text-foreground" : "text-muted-foreground"}`}>{s.label}</span>
          </li>
        );
      })}
    </ol>
  );
}
