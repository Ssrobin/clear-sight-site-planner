import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import type { Fit } from "./fit";

export function PhotographicFrame({ url, fit, scale, lift, visible }: { url: string; fit: Fit; scale: number; lift: number; visible: boolean }) {
  const host = useRef<HTMLDivElement>(null);
  const draw = useRef<(() => void) | null>(null);
  const state = useRef({ fit, scale, lift, visible });
  const [failed, setFailed] = useState(false);
  useEffect(() => { state.current = { fit, scale, lift, visible }; draw.current?.(); }, [fit, scale, lift, visible]);
  useEffect(() => {
    const element = host.current;
    if (!element) return;
    let renderer: THREE.WebGLRenderer;
    try { renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }); }
    catch { setFailed(true); return; }
    setFailed(false);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearAlpha(0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.className = "h-full w-full";
    element.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, 1, .1, 20);
    camera.position.z = 4;
    const geometry = new THREE.PlaneGeometry(1, 1);
    const material = new THREE.MeshBasicMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false });
    const frame = new THREE.Mesh(geometry, material);
    scene.add(frame);
    let texture: THREE.Texture | undefined;
    let disposed = false;
    let imageAspect = 3;
    const render = () => {
      const width = element.clientWidth; const height = element.clientHeight;
      if (!width || !height || disposed) return;
      renderer.setSize(width, height, false);
      camera.aspect = width / height; camera.updateProjectionMatrix();
      const viewHeight = 2 * Math.tan(THREE.MathUtils.degToRad(20)) * 4;
      const viewWidth = viewHeight * camera.aspect;
      const current = state.current;
      const size = current.fit.w * current.scale * viewWidth / Math.max(.66, Math.cos(current.fit.yaw));
      frame.scale.set(size, size / imageAspect, 1);
      frame.position.set((current.fit.x - .5) * viewWidth, (.5 - current.fit.y - current.lift / 100) * viewHeight, 0);
      frame.rotation.set(current.fit.pitch, -current.fit.yaw, -current.fit.angle, "ZYX");
      frame.visible = current.visible && Boolean(texture);
      renderer.render(scene, camera);
    };
    draw.current = render;
    const observer = new ResizeObserver(render); observer.observe(element);
    new THREE.TextureLoader().load(url, (loaded) => {
      if (disposed) { loaded.dispose(); return; }
      texture = loaded; loaded.colorSpace = THREE.SRGBColorSpace;
      const image = loaded.image as HTMLImageElement;
      imageAspect = image.width / image.height;
      material.map = loaded; material.needsUpdate = true; render();
    }, undefined, () => { if (!disposed) setFailed(true); });
    render();
    return () => { disposed = true; draw.current = null; observer.disconnect(); texture?.dispose(); material.dispose(); geometry.dispose(); renderer.dispose(); renderer.domElement.remove(); };
  }, [url]);
  return <div ref={host} className="pointer-events-none absolute inset-0" aria-label="Photographic frame preview">
    {failed && visible && <img src={url} alt="" className="absolute" style={{ left: `${fit.x*100}%`, top: `${(fit.y+lift/100)*100}%`, width: `${fit.w*scale*100}%`, transform: `translate(-50%, -50%) rotate(${fit.angle}rad)` }} />}
  </div>;
}