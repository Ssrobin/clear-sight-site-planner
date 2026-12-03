import harbor from "@/assets/tryon/harbor-round.asset.json";
import metro from "@/assets/tryon/metro-rectangle.asset.json";
import bloom from "@/assets/tryon/bloom-cat-eye.asset.json";
import sky from "@/assets/tryon/sky-aviator.asset.json";
import coast from "@/assets/tryon/coast-square.asset.json";
import focus from "@/assets/tryon/focus-blue-light.asset.json";
import kids from "@/assets/tryon/little-explorer.asset.json";

// Product IDs, not shape guesses: never show another product's frame as this one.
const TEXTURES: Record<string, string> = {
  "102ea974-cd0d-4f69-a8b6-31e1c769d5e1": harbor.url,
  "e8d2f1f1-fc97-462d-8171-a792e0434a5a": metro.url,
  "73d50915-52a7-4fce-926c-0e108312a3d1": bloom.url,
  "01141eb3-9b38-44e2-8b46-90fd39b80925": sky.url,
  "5e463b74-6cce-446e-b0f4-89fa63704385": coast.url,
  "f6822305-051f-400f-baad-5a231b39b678": focus.url,
  "26da799d-64a6-4673-9198-b673a6e54fb3": kids.url,
};
export function frameTexture(id: string) { return TEXTURES[id]; }