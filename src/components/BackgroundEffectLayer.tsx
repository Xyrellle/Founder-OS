import { useEffect, useRef, useState } from "react";
import { useTheme } from "./ThemeProvider";

/**
 * Liquid Fluid theme canvas — mouse-reactive 2D fluid blobs (not CSS drift).
 * Cap DPR, pause when hidden, cleanup RAF, reduced-motion → static wash.
 * Owns the main stage visually while Theme Preset = Liquid Fluid;
 * sidebar stays readable (layer sits under chrome / behind content).
 */
export default function BackgroundEffectLayer() {
  const { themePreset } = useTheme();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    function sync() {
      setReduced(mq.matches);
    }
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (themePreset !== "liquid-fluid") return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf = 0;
    let running = false;
    let w = 0;
    let h = 0;
    let dpr = 1;
    let lastT = 0;
    const mouse = { x: 0.5, y: 0.45, tx: 0.5, ty: 0.45, active: false };
    const blobs = [
      { x: 0.28, y: 0.35, r: 0.22, phase: 0 },
      { x: 0.62, y: 0.48, r: 0.18, phase: 1.7 },
      { x: 0.45, y: 0.7, r: 0.2, phase: 3.1 },
      { x: 0.75, y: 0.28, r: 0.14, phase: 4.4 },
    ];

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas!.width = Math.floor(w * dpr);
      canvas!.height = Math.floor(h * dpr);
      canvas!.style.width = `${w}px`;
      canvas!.style.height = `${h}px`;
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function onMove(e: PointerEvent) {
      if (e.pointerType && e.pointerType !== "mouse") return;
      mouse.tx = e.clientX / Math.max(1, w);
      mouse.ty = e.clientY / Math.max(1, h);
      mouse.active = true;
      ensureRaf();
    }

    function onLeave() {
      mouse.active = false;
    }

    function ensureRaf() {
      if (!running && !document.hidden) {
        running = true;
        raf = requestAnimationFrame(tick);
      }
    }

    function onVisibility() {
      if (document.hidden) {
        running = false;
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
      } else {
        ensureRaf();
      }
    }

    function paintStatic() {
      ctx!.clearRect(0, 0, w, h);
      const g = ctx!.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, "rgba(16, 42, 34, 0.55)");
      g.addColorStop(0.5, "rgba(20, 55, 70, 0.4)");
      g.addColorStop(1, "rgba(12, 28, 40, 0.5)");
      ctx!.fillStyle = g;
      ctx!.fillRect(0, 0, w, h);
    }

    function tick(now: number) {
      raf = 0;
      if (document.hidden) {
        running = false;
        return;
      }
      const dt = Math.min(32, now - (lastT || now)) / 16.67;
      lastT = now;

      mouse.x += (mouse.tx - mouse.x) * 0.08 * dt;
      mouse.y += (mouse.ty - mouse.y) * 0.08 * dt;

      ctx!.clearRect(0, 0, w, h);
      ctx!.globalCompositeOperation = "source-over";
      ctx!.fillStyle = "rgba(4, 10, 12, 0.35)";
      ctx!.fillRect(0, 0, w, h);
      ctx!.globalCompositeOperation = "lighter";

      for (let i = 0; i < blobs.length; i++) {
        const b = blobs[i]!;
        b.phase += 0.012 * dt * (1 + i * 0.15);
        const pull = mouse.active ? 0.045 : 0.018;
        const homeX = 0.22 + i * 0.18;
        const homeY = 0.3 + (i % 3) * 0.18;
        const tx = mouse.active
          ? mouse.x + Math.cos(b.phase) * 0.08
          : homeX + Math.sin(b.phase) * 0.04;
        const ty = mouse.active
          ? mouse.y + Math.sin(b.phase * 1.1) * 0.08
          : homeY + Math.cos(b.phase * 0.9) * 0.04;
        b.x += (tx - b.x) * pull * dt;
        b.y += (ty - b.y) * pull * dt;
        const pulse = 1 + Math.sin(b.phase) * 0.08;
        const cx = b.x * w;
        const cy = b.y * h;
        const rad = Math.min(w, h) * b.r * pulse;
        const grd = ctx!.createRadialGradient(cx, cy, rad * 0.05, cx, cy, rad);
        if (i % 3 === 0) {
          grd.addColorStop(0, "rgba(52, 211, 153, 0.42)");
          grd.addColorStop(0.55, "rgba(34, 211, 238, 0.18)");
        } else if (i % 3 === 1) {
          grd.addColorStop(0, "rgba(96, 165, 250, 0.38)");
          grd.addColorStop(0.55, "rgba(52, 211, 153, 0.14)");
        } else {
          grd.addColorStop(0, "rgba(167, 139, 250, 0.32)");
          grd.addColorStop(0.55, "rgba(34, 211, 238, 0.12)");
        }
        grd.addColorStop(1, "rgba(0,0,0,0)");
        ctx!.fillStyle = grd;
        ctx!.beginPath();
        ctx!.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx!.fill();
      }

      // Soft follow spotlight
      const sx = mouse.x * w;
      const sy = mouse.y * h;
      const spot = ctx!.createRadialGradient(sx, sy, 0, sx, sy, Math.min(w, h) * 0.35);
      spot.addColorStop(0, "rgba(110, 231, 183, 0.16)");
      spot.addColorStop(1, "rgba(0,0,0,0)");
      ctx!.fillStyle = spot;
      ctx!.beginPath();
      ctx!.arc(sx, sy, Math.min(w, h) * 0.35, 0, Math.PI * 2);
      ctx!.fill();

      ctx!.globalCompositeOperation = "source-over";
      running = true;
      raf = requestAnimationFrame(tick);
    }

    resize();
    if (reduced) {
      paintStatic();
    } else {
      ensureRaf();
    }
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerleave", onLeave);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerleave", onLeave);
      document.removeEventListener("visibilitychange", onVisibility);
      if (raf) cancelAnimationFrame(raf);
      running = false;
      ctx.clearRect(0, 0, w, h);
    };
  }, [themePreset, reduced]);

  if (themePreset !== "liquid-fluid") return null;

  return (
    <canvas
      ref={canvasRef}
      className="bg-effect-layer bg-effect-layer--liquid-fluid"
      aria-hidden="true"
      data-liquid-fluid="1"
    />
  );
}
