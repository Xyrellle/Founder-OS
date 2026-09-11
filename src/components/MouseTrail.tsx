import { useEffect, useRef } from "react";
import { useMouseTrail } from "./MouseTrailProvider";

/** Short elegant chain — keep within 5–8. */
const POINT_COUNT = 7;

/** Lead follower easing (higher = snappier). Tuned for soft Framer-like lag. */
const LEAD_EASING = 0.16;

/** Tail points ease toward previous; later points lag more. */
const TAIL_EASING_START = 0.2;
const TAIL_EASING_STEP = 0.022;

const HOVER_SELECTOR = "a,button,[role='button'],.project-card";
const CLICK_PULSE_MS = 190;
const SPEED_REF_PX = 28;
const FADE_OUT = 0.88;
const VISIBLE_FLOOR = 0.015;

type TrailPoint = {
  el: HTMLSpanElement;
  x: number;
  y: number;
};

/**
 * Premium emerald/mint pointer follower (DOM + one RAF).
 * System cursor stays visible. Runs only when preference is on and
 * environment allows (fine pointer, not reduced-motion). Pauses when tab hidden.
 */
export default function MouseTrail() {
  const { enabled, effectStyle } = useMouseTrail();
  const layerRef = useRef<HTMLDivElement | null>(null);
  const pointsRef = useRef<TrailPoint[]>([]);
  const haloRef = useRef<HTMLSpanElement | null>(null);
  const pulseRef = useRef<HTMLSpanElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const targetRef = useRef({ x: 0, y: 0, active: false });
  const hoverRef = useRef(false);
  const pulseUntilRef = useRef(0);
  const lastSampleRef = useRef({ x: 0, y: 0, t: 0 });
  const speedRef = useRef(0);
  const opacityRef = useRef(0);
  const hoverScaleRef = useRef(1);
  const runningRef = useRef(false);
  const initializedRef = useRef(false);

  useEffect(() => {
    function stopRaf() {
      if (rafRef.current != null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      runningRef.current = false;
    }

    function clearLayer() {
      const layer = layerRef.current;
      if (layer) layer.replaceChildren();
      pointsRef.current = [];
      haloRef.current = null;
      pulseRef.current = null;
      targetRef.current.active = false;
      hoverRef.current = false;
      pulseUntilRef.current = 0;
      speedRef.current = 0;
      opacityRef.current = 0;
      hoverScaleRef.current = 1;
      initializedRef.current = false;
    }

    if (!enabled) {
      stopRaf();
      clearLayer();
      return;
    }

    const layer = layerRef.current;
    if (!layer) return;

    layer.replaceChildren();
    const points: TrailPoint[] = [];
    for (let i = 0; i < POINT_COUNT; i++) {
      const el = document.createElement("span");
      el.className = `mouse-trail-dot mouse-trail-dot--${i}`;
      el.setAttribute("aria-hidden", "true");
      el.style.opacity = "0";
      el.style.transform = "translate3d(-100px,-100px,0) scale(0)";
      layer.appendChild(el);
      points.push({ el, x: 0, y: 0 });
    }
    pointsRef.current = points;

    const halo = document.createElement("span");
    halo.className = "mouse-trail-halo";
    halo.setAttribute("aria-hidden", "true");
    halo.style.opacity = "0";
    layer.appendChild(halo);
    haloRef.current = halo;

    const pulse = document.createElement("span");
    pulse.className = "mouse-trail-pulse";
    pulse.setAttribute("aria-hidden", "true");
    pulse.style.opacity = "0";
    layer.appendChild(pulse);
    pulseRef.current = pulse;

    function ensureRaf() {
      if (!runningRef.current) {
        runningRef.current = true;
        rafRef.current = requestAnimationFrame(tick);
      }
    }

    function onMove(e: PointerEvent) {
      if (e.pointerType && e.pointerType !== "mouse") return;
      const t = performance.now();
      const prev = lastSampleRef.current;
      if (prev.t > 0) {
        const dt = Math.max(1, t - prev.t);
        const dx = e.clientX - prev.x;
        const dy = e.clientY - prev.y;
        const instant = Math.hypot(dx, dy) / (dt / 16.67);
        speedRef.current = speedRef.current * 0.72 + instant * 0.28;
      }
      lastSampleRef.current = { x: e.clientX, y: e.clientY, t };
      targetRef.current = { x: e.clientX, y: e.clientY, active: true };

      const over = (e.target as Element | null)?.closest?.(HOVER_SELECTOR);
      hoverRef.current = Boolean(over);
      ensureRaf();
    }

    function onDown(e: PointerEvent) {
      if (e.pointerType && e.pointerType !== "mouse") return;
      if (!targetRef.current.active) {
        targetRef.current = { x: e.clientX, y: e.clientY, active: true };
      }
      pulseUntilRef.current = performance.now() + CLICK_PULSE_MS;
      ensureRaf();
    }

    function onLeave() {
      targetRef.current.active = false;
      hoverRef.current = false;
      ensureRaf();
    }

    function onVisibility() {
      if (document.hidden) {
        targetRef.current.active = false;
        hoverRef.current = false;
        opacityRef.current = 0;
        for (const p of pointsRef.current) {
          p.el.style.opacity = "0";
        }
        if (haloRef.current) haloRef.current.style.opacity = "0";
        if (pulseRef.current) pulseRef.current.style.opacity = "0";
        stopRaf();
      }
    }

    function tick(now: number) {
      rafRef.current = null;
      if (document.hidden) {
        runningRef.current = false;
        return;
      }

      const target = targetRef.current;
      const pts = pointsRef.current;
      if (!pts.length) {
        runningRef.current = false;
        return;
      }

      if (target.active) {
        opacityRef.current = Math.min(1, opacityRef.current + 0.08);
      } else {
        opacityRef.current *= FADE_OUT;
        speedRef.current *= 0.9;
      }

      const hoverGoal = hoverRef.current && target.active ? 1.22 : 1;
      hoverScaleRef.current += (hoverGoal - hoverScaleRef.current) * 0.14;

      const stretch = Math.min(
        0.38,
        (speedRef.current / SPEED_REF_PX) * 0.22,
      );
      const converge = 1 - Math.min(0.12, stretch * 0.35);

      // Seed chain on first active sample so the follower doesn't leap from 0,0
      if (target.active && !initializedRef.current) {
        for (const p of pts) {
          p.x = target.x;
          p.y = target.y;
        }
        initializedRef.current = true;
      }
      if (!target.active && opacityRef.current < VISIBLE_FLOOR) {
        initializedRef.current = false;
      }

      pts[0].x += (target.x - pts[0].x) * LEAD_EASING;
      pts[0].y += (target.y - pts[0].y) * LEAD_EASING;

      for (let i = 1; i < pts.length; i++) {
        const ease = Math.max(0.06, TAIL_EASING_START - i * TAIL_EASING_STEP);
        pts[i].x += (pts[i - 1].x - pts[i].x) * ease;
        pts[i].y += (pts[i - 1].y - pts[i].y) * ease;
      }

      const baseOpacity = opacityRef.current;
      let anyVisible = false;

      for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        const t = i / (pts.length - 1 || 1);
        const sizeScale =
          (1.05 - t * 0.72) * hoverScaleRef.current * (1 + stretch * (1 - t)) * converge;
        const opacity =
          baseOpacity *
          (0.72 - t * 0.58) *
          (hoverRef.current && i === 0 ? 0.95 : 0.82);

        if (opacity > VISIBLE_FLOOR) anyVisible = true;

        p.el.style.transform = `translate3d(${p.x}px, ${p.y}px, 0) translate(-50%, -50%) scale(${sizeScale})`;
        p.el.style.opacity = String(Math.max(0, opacity));
      }

      const lead = pts[0];
      const halo = haloRef.current;
      if (halo) {
        const haloOpacity =
          baseOpacity * (hoverRef.current ? 0.38 : 0.12) * hoverScaleRef.current;
        const haloScale = (hoverRef.current ? 1.55 : 1.1) * (1 + stretch * 0.15);
        halo.style.transform = `translate3d(${lead.x}px, ${lead.y}px, 0) translate(-50%, -50%) scale(${haloScale})`;
        halo.style.opacity = String(Math.max(0, haloOpacity));
        if (haloOpacity > VISIBLE_FLOOR) anyVisible = true;
      }

      const pulse = pulseRef.current;
      if (pulse) {
        const remain = pulseUntilRef.current - now;
        if (remain > 0) {
          const life = 1 - remain / CLICK_PULSE_MS;
          const pulseScale = 0.85 + life * 1.55;
          const pulseOpacity = (1 - life) * 0.45 * baseOpacity;
          pulse.style.transform = `translate3d(${lead.x}px, ${lead.y}px, 0) translate(-50%, -50%) scale(${pulseScale})`;
          pulse.style.opacity = String(Math.max(0, pulseOpacity));
          anyVisible = true;
        } else {
          pulse.style.opacity = "0";
        }
      }

      if (target.active || anyVisible || pulseUntilRef.current > now) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        runningRef.current = false;
        opacityRef.current = 0;
      }
    }

    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onDown, { passive: true });
    window.addEventListener("pointerleave", onLeave);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerleave", onLeave);
      document.removeEventListener("visibilitychange", onVisibility);
      stopRaf();
      clearLayer();
    };
  }, [enabled]);

  return (
    <div
      ref={layerRef}
      className={`mouse-trail-layer mouse-trail-layer--${effectStyle}`}
      data-trail-effect={effectStyle}
      aria-hidden="true"
    />
  );
}
