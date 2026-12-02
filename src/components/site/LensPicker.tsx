import { useQuery } from "@tanstack/react-query";
import { Glasses, Square } from "lucide-react";
import { formatPrice, lensOptionsQuery } from "@/lib/catalog";
import { POWER_OPTIONS, type CartLine, type LensOption, type LensType } from "@/lib/cart-math";

export type LensChoice = { lensType: LensType; rightPower: string; leftPower: string };
export const DEFAULT_LENS: LensChoice = { lensType: "clear", rightPower: "0.00", leftPower: "0.00" };

/** Categories where a customer picks lenses and eye power. */
export function needsLens(category: string) {
  return ["eyeglasses", "kids", "blue-light", "sunglasses"].includes(category);
}

/** Active lens options the owner manages in admin (name + extra price). */
export function useLensPrices(): LensOption[] {
  const { data } = useQuery(lensOptionsQuery());
  return (data ?? []).map((o) => ({ code: o.code, name: o.name, price: o.price }));
}

export function LensPicker({ value, onChange }: { value: LensChoice; onChange: (v: LensChoice) => void }) {
  const { data = [] } = useQuery(lensOptionsQuery());
  const withPower = value.lensType !== "none";
  const options = [...data.map((o) => ({ code: o.code, name: o.name, sub: o.description, price: o.price })), { code: "none", name: "Frame only", sub: "No lenses fitted", price: 0 }];
  return (
    <div className="space-y-4">
      <div>
        <p className="text-sm font-semibold">Choose lenses</p>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {options.map((o) => {
            const active = value.lensType === o.code;
            const Icon = o.code === "none" ? Square : Glasses;
            return (
              <button
                type="button"
                key={o.code}
                onClick={() => onChange({ ...value, lensType: o.code })}
                className={`flex flex-col items-start rounded-2xl border p-3 text-left transition-all ${active ? "border-primary bg-accent ring-2 ring-primary/20" : "bg-card hover:border-primary"}`}
              >
                <Icon className="h-4 w-4 text-primary" />
                <span className="mt-1 text-sm font-semibold">{o.name}</span>
                {o.sub && <span className="text-xs text-muted-foreground">{o.sub}</span>}
                <span className="mt-1 text-xs font-medium text-primary">{o.price > 0 ? `+ ${formatPrice(o.price)}` : "Included"}</span>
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

export function LensInfo({ line }: { line: Pick<CartLine, "lensType" | "lensName" | "rightPower" | "leftPower"> }) {
  if (!line.lensType) return null;
  return (
    <span className="text-xs text-muted-foreground">
      {line.lensType === "none" ? "Frame only" : line.lensName ?? line.lensType.replace(/_/g, " ")}
      {line.lensType !== "none" && line.rightPower && ` · R ${line.rightPower} / L ${line.leftPower}`}
    </span>
  );
}
