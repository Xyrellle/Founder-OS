import { useEffect, useRef } from "react";
import { readTrailRgb } from "../lib/mouseTrail";
import { useMouseTrail } from "./MouseTrailProvider";

type Pt = { x: number; y: number };

type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
};

/**
 * Distinct lightweight canvas trails (independent of Framer modules).
 * Cleanup on disable / unmount. Respects reduced-motion via provider.
 */
export default function MouseTrail() {
  const { enabled, effectStyle } = useMouseTrail();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!enabled) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf = 0;
    let running = false;
    let w = 0;
    let h = 0;
    let dpr = 1;

    const target: Pt & { active: boolean } = { x: 0, y: 0, active: false };
    const lead: Pt = { x: 0, y: 0 };
    const chain: Pt[] = Array.from({ length: 10 }, () => ({ x: 0, y: 0 }));
    const scribble: Pt[] = [];
    const particles: Particle[] = [];
    let initialized = false;
    let hover = false;
    let opacity = 0;
    let lastT = 0;
    let blobPhase = 0;
    let ringScale = 1;

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas!.width = Math.floor(w * dpr);
      canvas!.height = Math.floor(h * dpr);
      canvas!.style.width = `${w}px`;
      canvas!.style.height = `${h}px`;
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function ensureRaf() {
      if (!running) {
        running = true;
        raf = requestAnimationFrame(tick);
      }
    }

    function spawnFirework(x: number, y: number, burst: boolean) {
      const n = burst ? 14 : 3;
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = burst ? 1.8 + Math.random() * 3.2 : 0.6 + Math.random() * 1.4;
        particles.push({
          x,
          y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - (burst ? 0.6 : 0),
          life: 1,
          max: burst ? 0.55 + Math.random() * 0.35 : 0.35 + Math.random() * 0.25,
          size: burst ? 2.2 + Math.random() * 2 : 1.4 + Math.random(),
        });
      }
      if (particles.length > 120) particles.splice(0, particles.length - 120);
    }

    function onMove(e: PointerEvent) {
      if (e.pointerType && e.pointerType !== "mouse") return;
      target.x = e.clientX;
      target.y = e.clientY;
      target.active = true;
      hover = Boolean(
        (e.target as Element | null)?.closest?.(
          "a,button,[role='button'],.project-card",
        ),
      );
      if (effectStyle === "scribble") {
        const last = scribble[scribble.length - 1];
        if (!last || Math.hypot(last.x - target.x, last.y - target.y) > 2.5) {
          scribble.push({ x: target.x, y: target.y });
          if (scribble.length > 64) scribble.shift();
        }
      }
      if (effectStyle === "firework" && Math.random() < 0.18) {
        spawnFirework(target.x, target.y, false);
      }
      ensureRaf();
    }

    function onDown(e: PointerEvent) {
      if (e.pointerType && e.pointerType !== "mouse") return;
      target.x = e.clientX;
      target.y = e.clientY;
      target.active = true;
      if (effectStyle === "firework") spawnFirework(e.clientX, e.clientY, true);
      ensureRaf();
    }

    function onLeave() {
      target.active = false;
      hover = false;
      ensureRaf();
    }

    function onVisibility() {
      if (document.hidden) {
        target.active = false;
        opacity = 0;
        running = false;
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
        ctx!.clearRect(0, 0, w, h);
      }
    }

    function color() {
      return readTrailRgb();
    }

    function tick(now: number) {
      raf = 0;
      if (document.hidden) {
        running = false;
        return;
      }
      const dt = Math.min(32, now - (lastT || now)) / 16.67;
      lastT = now;

      if (target.active) opacity = Math.min(1, opacity + 0.1 * dt);
      else opacity *= Math.pow(0.88, dt);

      if (target.active && !initialized) {
        lead.x = target.x;
        lead.y = target.y;
        for (const p of chain) {
          p.x = target.x;
          p.y = target.y;
        }
        initialized = true;
      }
      if (!target.active && opacity < 0.02) initialized = false;

      // Ease chain
      lead.x += (target.x - lead.x) * 0.22 * dt;
      lead.y += (target.y - lead.y) * 0.22 * dt;
      chain[0]!.x += (lead.x - chain[0]!.x) * 0.28 * dt;
      chain[0]!.y += (lead.y - chain[0]!.y) * 0.28 * dt;
      for (let i = 1; i < chain.length; i++) {
        const ease = Math.max(0.08, 0.24 - i * 0.018);
        chain[i]!.x += (chain[i - 1]!.x - chain[i]!.x) * ease * dt;
        chain[i]!.y += (chain[i - 1]!.y - chain[i]!.y) * ease * dt;
      }

      ringScale += ((hover ? 1.35 : 1) - ringScale) * 0.16 * dt;
      blobPhase += 0.045 * dt;

      if (effectStyle === "scribble" && !target.active && scribble.length) {
        if (Math.random() < 0.4) scribble.shift();
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i]!;
        p.life -= (1 / 60) * dt * (1 / p.max);
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 0.04 * dt;
        if (p.life <= 0) particles.splice(i, 1);
      }

      ctx!.clearRect(0, 0, w, h);
      const { r, g, b } = color();
      const a = opacity;

      if (a > 0.01) {
        if (effectStyle === "default") {
          for (let i = chain.length - 1; i >= 0; i--) {
            const t = i / (chain.length - 1 || 1);
            const rad = (7 - t * 5) * (hover ? 1.15 : 1);
            ctx!.beginPath();
            ctx!.fillStyle = `rgba(${r},${g},${b},${a * (0.55 - t * 0.45)})`;
            ctx!.arc(chain[i]!.x, chain[i]!.y, rad, 0, Math.PI * 2);
            ctx!.fill();
          }
          ctx!.beginPath();
          ctx!.fillStyle = `rgba(${r},${g},${b},${a * 0.18})`;
          ctx!.arc(lead.x, lead.y, hover ? 18 : 12, 0, Math.PI * 2);
          ctx!.fill();
        } else if (effectStyle === "liquid") {
          const pts = chain.slice(0, 7);
          ctx!.beginPath();
          for (let i = 0; i < pts.length; i++) {
            const p = pts[i]!;
            const wobble =
              Math.sin(blobPhase + i * 0.9) * (4 + i * 0.6) * (hover ? 1.2 : 1);
            const x = p.x + wobble;
            const y = p.y + Math.cos(blobPhase * 1.1 + i) * 3;
            if (i === 0) ctx!.moveTo(x, y);
            else ctx!.lineTo(x, y);
          }
          for (let i = pts.length - 1; i >= 0; i--) {
            const p = pts[i]!;
            const wobble =
              Math.sin(blobPhase + i * 0.9 + 2) * (6 + i) * (hover ? 1.25 : 1);
            ctx!.lineTo(p.x - wobble, p.y + Math.sin(blobPhase + i) * 4);
          }
          ctx!.closePath();
          const grd = ctx!.createRadialGradient(
            lead.x,
            lead.y,
            4,
            lead.x,
            lead.y,
            40,
          );
          grd.addColorStop(0, `rgba(${r},${g},${b},${a * 0.55})`);
          grd.addColorStop(1, `rgba(${r},${g},${b},0)`);
          ctx!.fillStyle = grd;
          ctx!.fill();
          ctx!.beginPath();
          ctx!.fillStyle = `rgba(${r},${g},${b},${a * 0.35})`;
          ctx!.arc(
            lead.x,
            lead.y,
            10 + Math.sin(blobPhase) * 2,
            0,
            Math.PI * 2,
          );
          ctx!.fill();
        } else if (effectStyle === "cursor") {
          const rad = 14 * ringScale;
          ctx!.beginPath();
          ctx!.strokeStyle = `rgba(${r},${g},${b},${a * 0.85})`;
          ctx!.lineWidth = 1.6;
          ctx!.arc(lead.x, lead.y, rad, 0, Math.PI * 2);
          ctx!.stroke();
          ctx!.beginPath();
          ctx!.strokeStyle = `rgba(${r},${g},${b},${a * 0.35})`;
          ctx!.lineWidth = 1;
          ctx!.arc(lead.x, lead.y, rad + 5, 0, Math.PI * 2);
          ctx!.stroke();
          ctx!.beginPath();
          ctx!.fillStyle = `rgba(${r},${g},${b},${a * 0.9})`;
          ctx!.arc(lead.x, lead.y, 2.2, 0, Math.PI * 2);
          ctx!.fill();
        } else if (effectStyle === "scribble") {
          if (scribble.length > 1) {
            ctx!.beginPath();
            ctx!.lineJoin = "round";
            ctx!.lineCap = "round";
            ctx!.strokeStyle = `rgba(${r},${g},${b},${a * 0.7})`;
            ctx!.lineWidth = 2.1;
            ctx!.moveTo(scribble[0]!.x, scribble[0]!.y);
            for (let i = 1; i < scribble.length; i++) {
              const p = scribble[i]!;
              const jitter = Math.sin(i * 0.7 + blobPhase) * 0.8;
              ctx!.lineTo(p.x + jitter, p.y - jitter);
            }
            ctx!.stroke();
            // fade tail by overlaying softer second stroke
            ctx!.beginPath();
            ctx!.strokeStyle = `rgba(${r},${g},${b},${a * 0.25})`;
            ctx!.lineWidth = 4;
            ctx!.moveTo(scribble[0]!.x, scribble[0]!.y);
            for (let i = 1; i < scribble.length; i++) {
              ctx!.lineTo(scribble[i]!.x, scribble[i]!.y);
            }
            ctx!.stroke();
          }
        } else if (effectStyle === "firework") {
          for (const p of particles) {
            const life = Math.max(0, p.life);
            ctx!.beginPath();
            ctx!.fillStyle = `rgba(${r},${g},${b},${a * life * 0.9})`;
            ctx!.arc(p.x, p.y, p.size * life, 0, Math.PI * 2);
            ctx!.fill();
          }
          ctx!.beginPath();
          ctx!.fillStyle = `rgba(${r},${g},${b},${a * 0.5})`;
          ctx!.arc(lead.x, lead.y, 3.5, 0, Math.PI * 2);
          ctx!.fill();
        }
      }

      const keep =
        target.active ||
        opacity > 0.02 ||
        particles.length > 0 ||
        scribble.length > 1;
      if (keep) {
        raf = requestAnimationFrame(tick);
      } else {
        running = false;
        ctx!.clearRect(0, 0, w, h);
      }
    }

    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onDown, { passive: true });
    window.addEventListener("pointerleave", onLeave);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerleave", onLeave);
      document.removeEventListener("visibilitychange", onVisibility);
      if (raf) cancelAnimationFrame(raf);
      running = false;
      ctx.clearRect(0, 0, w, h);
    };
  }, [enabled, effectStyle]);

  return (
    <canvas
      ref={canvasRef}
      className={`mouse-trail-layer mouse-trail-layer--${effectStyle}`}
      data-trail-effect={effectStyle}
      aria-hidden="true"
    />
  );
}
