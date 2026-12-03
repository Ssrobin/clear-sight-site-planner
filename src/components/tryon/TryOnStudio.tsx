import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, ImageUp, Loader2, RefreshCw, ShoppingBag, Download } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { formatPrice, productImageUrl, type Product } from "@/lib/catalog";
import { PhotographicFrame } from "./PhotographicFrame";
import { frameTexture } from "./frame-assets";
import { DEFAULT_FIT, fitFromLandmarks, smoothFit, type Fit, type Point } from "./fit";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

type Landmarker = {
  detectForVideo: (v: HTMLVideoElement, t: number) => { faceLandmarks: Point[][] };
  detect: (i: HTMLImageElement) => { faceLandmarks: Point[][] };
  setOptions: (o: { runningMode: "VIDEO" | "IMAGE" }) => Promise<void>;
  close: () => void;
};
const WASM = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.3/wasm";
const MODEL = "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";

export function TryOnStudio({ frames, initialId }: { frames: Product[]; initialId?: string | undefined }) {
  const [selected, setSelected] = useState<Product | undefined>(frames.find((f) => f.id === initialId) ?? frames[0]);
  const [mode, setMode] = useState<"idle" | "camera" | "photo">("idle");
  const [photo, setPhoto] = useState<string | null>(null);
  const [aspect, setAspect] = useState(4 / 3);
  const [fit, setFit] = useState<Fit>(DEFAULT_FIT);
  const [tracking, setTracking] = useState<"loading" | "on" | "off">("loading");
  const [scale, setScale] = useState(1);
  const [lift, setLift] = useState(0);
  const videoRef = useRef<HTMLVideoElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const lmRef = useRef<Landmarker | null>(null);
  const rafRef = useRef<number>(0);
  const fileRef = useRef<HTMLInputElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const [faceFound, setFaceFound] = useState(false);
  const lastFace = useRef(0);
  const { data: customTexture } = useQuery({
    queryKey: ["tryon-photo", selected?.try_on_image_path],
    enabled: Boolean(selected?.try_on_image_path),
    queryFn: async () => {
      if (!selected?.try_on_image_path) return null;
      const { data, error } = await supabase.storage.from("product-images").createSignedUrl(selected.try_on_image_path, 3600);
      if (error) throw error;
      return data.signedUrl;
    },
  });
  const texture = customTexture ?? (selected ? frameTexture(selected.id) : undefined);
  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo); }, [photo]);

  // Load face tracking once (browser only)
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { FaceLandmarker, FilesetResolver } = await import("@mediapipe/tasks-vision");
        const fileset = await FilesetResolver.forVisionTasks(WASM);
        const lm = await FaceLandmarker.createFromOptions(fileset, {
          baseOptions: { modelAssetPath: MODEL, delegate: "GPU" },
          runningMode: "VIDEO",
          numFaces: 1,
        });
        if (cancelled) return lm.close();
        lmRef.current = lm as unknown as Landmarker;
        setTracking("on");
      } catch (e) {
        console.warn("Face tracking unavailable", e);
        if (!cancelled) setTracking("off");
      }
    })();
    return () => {
      cancelled = true;
      lmRef.current?.close();
      lmRef.current = null;
    };
  }, []);

  const stopCamera = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  useEffect(() => stopCamera, [stopCamera]);

  const loop = useCallback(() => {
    const v = videoRef.current;
    const lm = lmRef.current;
    if (v && lm && v.readyState >= 2) {
      try {
        const r = lm.detectForVideo(v, performance.now());
        const pts = r.faceLandmarks?.[0];
        if (pts) {
          const next = fitFromLandmarks(pts, v.videoWidth / v.videoHeight);
          if (next) { lastFace.current = performance.now(); setFaceFound(true); setFit((prev) => smoothFit(prev, next)); }
        } else if (performance.now() - lastFace.current > 300) {
          setFaceFound(false);
        }
      } catch {
        /* skip frame */
      }
    }
    rafRef.current = requestAnimationFrame(loop);
  }, []);

  const startCamera = async () => {
    stopCamera();
    setPhoto(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 960 }, height: { ideal: 720 } }, audio: false });
      streamRef.current = stream;
      setMode("camera");
      setFit(DEFAULT_FIT);
      setFaceFound(false);
      requestAnimationFrame(async () => {
        const v = videoRef.current;
        if (!v) return;
        v.srcObject = stream;
        await v.play().catch(() => {});
        setAspect(v.videoWidth && v.videoHeight ? v.videoWidth / v.videoHeight : 4 / 3);

      });
    } catch {
      toast.error("Camera not available. Please allow camera access or upload a photo instead.");
    }
  };

  const onPhoto = (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith("image/") || file.size > 10 * 1024 * 1024) { toast.error("Choose an image smaller than 10MB"); return; }
    stopCamera();
    setFaceFound(false);
    const url = URL.createObjectURL(file);
    setPhoto(url);
    setMode("photo");
    setFit(DEFAULT_FIT);
  };

  const onPhotoLoaded = async () => {
    const img = imgRef.current;
    if (!img) return;
    setAspect(img.naturalWidth / img.naturalHeight);
    const lm = lmRef.current;
    if (!lm) return;
    try {
      await lm.setOptions({ runningMode: "IMAGE" });
      const r = lm.detect(img);
      const pts = r.faceLandmarks?.[0];
      const next = pts ? fitFromLandmarks(pts, img.naturalWidth / img.naturalHeight) : null;
      if (next) { setFit(next); setFaceFound(true); }
      else toast("No face found — use the sliders to place the frame.");
    } catch {
      /* manual */
    }
  };

  useEffect(() => {
    if (tracking !== "on" || mode === "idle") return;
    let off = false;
    if (mode === "photo") void onPhotoLoaded();
    else void lmRef.current?.setOptions({ runningMode: "VIDEO" }).then(() => { if (!off) loop(); });
    return () => { off = true; cancelAnimationFrame(rafRef.current); };
  }, [tracking, mode, loop, photo]);

  const savePreview = () => {
    const media = mode === "camera" ? videoRef.current : imgRef.current;
    const overlay = previewRef.current?.querySelector("canvas");
    if (!media || !overlay || !faceFound) return;
    const output = document.createElement("canvas");
    output.width = overlay.width; output.height = overlay.height;
    const ctx = output.getContext("2d");
    if (!ctx) return;
    if (mode === "camera") { ctx.translate(output.width, 0); ctx.scale(-1, 1); }
    ctx.drawImage(media, 0, 0, output.width, output.height);
    ctx.drawImage(overlay, 0, 0, output.width, output.height);
    output.toBlob((blob) => { if (!blob) return; const url = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = url; a.download = "optoline-try-on.png"; a.click(); URL.revokeObjectURL(url); });
  };

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
      <div>
        <div ref={previewRef} className="relative mx-auto w-full overflow-hidden rounded-3xl bg-ink" style={{ aspectRatio: mode === "idle" ? "4 / 3" : String(aspect) }}>
          {mode === "idle" && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-5 p-6 text-center text-ink-foreground">
              {selected && <img src={texture ?? productImageUrl(selected)} alt={selected.name} className="h-28 w-64 object-contain" />}
              <p className="max-w-sm text-sm text-ink-foreground/75">Start your camera or upload a front-facing selfie. Your photo stays on your device.</p>
              <div className="flex flex-wrap justify-center gap-3">
                <Button variant="highlight" size="xl" onClick={startCamera}><Camera /> Use camera</Button>
                <Button variant="outline" size="xl" className="rounded-full bg-transparent text-ink-foreground hover:bg-ink-foreground/10 hover:text-ink-foreground" onClick={() => fileRef.current?.click()}><ImageUp /> Upload photo</Button>
              </div>
            </div>
          )}
          {mode !== "idle" && (
            <div className={`absolute inset-0 ${mode === "camera" ? "-scale-x-100" : ""}`}>
              {mode === "camera" ? (
                <video ref={videoRef} playsInline muted className="h-full w-full object-cover" />
              ) : (
                photo && <img ref={imgRef} src={photo} onLoad={onPhotoLoaded} alt="Your photo" className="h-full w-full object-cover" />
              )}
              {texture && <PhotographicFrame url={texture} fit={fit} scale={scale} lift={lift} visible={faceFound || tracking === "off"} />}
            </div>
          )}
          {mode !== "idle" && tracking === "loading" && (
            <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-card/90 px-3 py-1 text-xs"><Loader2 className="h-3 w-3 animate-spin" /> Loading face tracking…</span>
          )}
        </div>
        <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => onPhoto(e.target.files?.[0])} />

        {mode !== "idle" && (
          <div className="mt-4 grid gap-4 rounded-2xl border bg-card p-4 sm:grid-cols-[1fr_1fr_auto] sm:items-center">
            <label className="grid gap-2 text-xs font-medium text-muted-foreground">
              Frame size
              <Slider value={[scale]} min={0.7} max={1.4} step={0.01} onValueChange={(v) => setScale(v[0] ?? 1)} />
            </label>
            <label className="grid gap-2 text-xs font-medium text-muted-foreground">
              Move up / down
              <Slider value={[lift]} min={-15} max={15} step={0.5} onValueChange={(v) => setLift(v[0] ?? 0)} />
            </label>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" className="rounded-full" onClick={mode === "camera" ? () => fileRef.current?.click() : startCamera}>
                {mode === "camera" ? <><ImageUp /> Photo</> : <><Camera /> Camera</>}
              </Button>
              <Button variant="ghost" size="sm" className="rounded-full" onClick={() => { setScale(1); setLift(0); }}><RefreshCw /> Reset</Button>
              <Button variant="ghost" size="icon" onClick={savePreview} disabled={!faceFound || !texture} title="Save try-on photo" aria-label="Save try-on photo"><Download /></Button>
            </div>
          </div>
        )}
        {tracking === "off" && mode !== "idle" && (
          <p className="mt-2 text-xs text-muted-foreground">Automatic face tracking isn't supported on this device — use the sliders to place the frame.</p>
        )}
      </div>

      <aside className="space-y-4">
        {selected && !texture && <p className="text-sm text-muted-foreground">Front-view try-on photo not available for {selected.name} yet.</p>}
        {mode !== "idle" && tracking === "on" && !faceFound && <p className="text-sm text-muted-foreground">No face detected</p>}
        <h2 className="text-lg font-semibold">Choose a frame</h2>
        <div className="grid max-h-[520px] grid-cols-2 gap-3 overflow-y-auto pr-1">
          {frames.map((f) => (
            <Button
              variant="ghost"
              key={f.id}
              onClick={() => setSelected(f)}
              className={`block h-auto min-w-0 whitespace-normal rounded-2xl border bg-card p-2 text-left transition-all ${selected?.id === f.id ? "border-primary ring-2 ring-primary/30" : "hover:border-primary"}`}
            >
              <img src={productImageUrl(f)} alt="" className="aspect-square w-full rounded-xl object-cover" />
              <p className="mt-2 truncate px-1 text-sm font-medium">{f.name}</p>
              <p className="px-1 pb-1 text-xs text-primary">{formatPrice(f.price)}</p>
            </Button>
          ))}
        </div>
        {selected && (
          <div className="rounded-2xl bg-secondary p-4">
            <p className="font-display font-semibold">{selected.name}</p>
            <p className="text-sm text-primary">{formatPrice(selected.price)}</p>
            <div className="mt-3 flex gap-2">
              <Button asChild variant="hero" className="flex-1">
                <Link to="/product/$id" params={{ id: selected.id }}><ShoppingBag /> Choose lenses</Link>
              </Button>
              <Button asChild variant="outline" className="rounded-full">
                <Link to="/product/$id" params={{ id: selected.id }}>Details</Link>
              </Button>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
