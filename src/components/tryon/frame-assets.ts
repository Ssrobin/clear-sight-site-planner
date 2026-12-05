// Regular public PNGs keep try-on independent of Lovable's asset-serving route.
// Product IDs, not shape guesses: never show another product's frame as this one.
const TEXTURES: Record<string, string> = {
  "102ea974-cd0d-4f69-a8b6-31e1c769d5e1": "/images/tryon/harbor-round.png",
  "e8d2f1f1-fc97-462d-8171-a792e0434a5a": "/images/tryon/metro-rectangle.png",
  "73d50915-52a7-4fce-926c-0e108312a3d1": "/images/tryon/bloom-cat-eye.png",
  "01141eb3-9b38-44e2-8b46-90fd39b80925": "/images/tryon/sky-aviator.png",
  "5e463b74-6cce-446e-b0f4-89fa63704385": "/images/tryon/coast-square.png",
  "f6822305-051f-400f-baad-5a231b39b678": "/images/tryon/focus-blue-light.png",
  "26da799d-64a6-4673-9198-b673a6e54fb3": "/images/tryon/little-explorer.png",
};
export function frameTexture(id: string) { return TEXTURES[id]; }
