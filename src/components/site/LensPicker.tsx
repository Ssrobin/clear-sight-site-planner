import { useQuery } from "@tanstack/react-query";
import { Glasses, Sun, MonitorSmartphone, Square } from "lucide-react";
import { settingsQuery, formatPrice } from "@/lib/catalog";
import { LENS_LABELS, POWER_OPTIONS, lensPrice, type CartLine, type LensType } from "@/lib/cart-math";

export type LensChoice = { lensType: LensType; rightPower: string; leftPower: string };
export const DEFAULT_LENS: LensChoice = { lensType: "clear", rightPower: "0.00", leftPower: "0.00" };

/** Categories where a customer picks lenses and eye power. */
export function needsLens(category: string) {
  return ["eyeglasses", "kids", "blue-light", "sunglasses"].includes(category);
}

export function useLensPrices() {
  const { data } = useQuery(settingsQuery());
  return { blue_cut_price: data?.settings?.blue_cut_price ?? 0, photochromic_price: data?.settings?.photochromic_price ?? 0 };
}

const OPTIONS: { v: LensType; icon: typeof Glasses; sub: string }[] = [
  { v: "clear", icon: Glasses, sub: "Anti-glare, UV protection" },
  { v: "blue_cut", icon: MonitorSmartphone, sub: "Mobile / laptop screens" },
  { v: "photochromic", icon: Sun, sub: "Turns dark in sunlight" },
  { v: "none", icon: Square, sub: "No lenses fitted" },
];

export function LensPicker({ value, onChange }: { value: LensChoice; onChange: (v: LensChoice) => void }) {
  const prices = useLensPrices();
  const withPower = value.lensType !== "none";
  return (
    <div className="space-y-4">
      <div>
        <p className="text-sm font-semibold">Choose lenses</p>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {OPTIONS.map((o) => {
            const extra = lensPrice(o.v, prices);
            const active = value.lensType === o.v;
            return (
              <button
                type="button"
                key={o.v}
                onClick={() => onChange({ ...value, lensType: o.v })}
                className={`flex flex-col items-start rounded-2xl border p-3 text-left transition-all ${active ? "border-primary bg-accent ring-2 ring-primary/20" : "bg-card hover:border-primary"}`}
              >
                <o.icon className="h-4 w-4 text-primary" />
                <span className="mt-1 text-sm font-semibold">{LENS_LABELS[o.v]}</span>
                <span className="text-xs text-muted-foreground">{o.sub}</span>
                <span className="mt-1 text-xs font-medium text-primary">{extra > 0 ? `+ ${formatPrice(extra)}` : "Included"}</span>
              </button>
            );
          })}
        </div>
      </div>
      {withPower && (
        <div>
          <p className="text-sm font-semibold">Glass number (eye power)</p>
          <p className="text-xs text-muted-foreground">Choose 0.00 if you don't need a number. You can also upload your prescription at checkout.</p>
          <div className="mt-2 grid grid-cols-2 gap-3">
            {(["rightPower", "leftPower"] as const).map((k) => (
              <label key={k} className="text-xs font-medium text-muted-foreground">
                {k === "rightPower" ? "Right eye" : "Left eye"}
                <select
                  value={value[k]}
                  onChange={(e) => onChange({ ...value, [k]: e.target.value })}
                  className="mt-1 h-10 w-full rounded-xl border bg-card px-2 text-sm text-foreground"
                >
                  {POWER_OPTIONS.map((p) => <option key={p} value={p}>{p}</option>)}
                </select>
              </label>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function LensInfo({ line }: { line: Pick<CartLine, "lensType" | "rightPower" | "leftPower"> }) {
  if (!line.lensType) return null;
  return (
    <span className="text-xs text-muted-foreground">
      {LENS_LABELS[line.lensType]}
      {line.lensType !== "none" && line.rightPower && ` · R ${line.rightPower} / L ${line.leftPower}`}
    </span>
  );
}
