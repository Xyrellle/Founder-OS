import { useEffect, useRef } from "react";
import { useMouseTrail } from "./MouseTrailProvider";

const DOT_COUNT = 7;

type Dot = {
  el: HTMLSpanElement;
  x: number;
  y: number;
  opacity: number;
};

/**
 * Subtle emerald/mint pointer trail (DOM dots). Runs only when preference is on
 * and environment allows (fine pointer, not reduced-motion). Pauses when tab hidden.
 */
export default function MouseTrail() {
  const { enabled } = useMouseTrail();
  const layerRef = useRef<HTMLDivElement | null>(null);
  const dotsRef = useRef<Dot[]>([]);
  const rafRef = useRef<number | null>(null);
  const lastRef = useRef<{ x: number; y: number; t: number } | null>(null);
  const cursorRef = useRef({ x: 0, y: 0, active: false });

  useEffect(() => {
    if (!enabled) {
      if (rafRef.current != null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      const layer = layerRef.current;
      if (layer) layer.replaceChildren();
      dotsRef.current = [];
      lastRef.current = null;
      cursorRef.current.active = false;
      return;
    }

    const layer = layerRef.current;
    if (!layer) return;

    layer.replaceChildren();
    const dots: Dot[] = [];
    for (let i = 0; i < DOT_COUNT; i++) {
      const el = document.createElement("span");
      el.className = "mouse-trail-dot";
      el.setAttribute("aria-hidden", "true");
      el.style.opacity = "0";
      layer.appendChild(el);
      dots.push({ el, x: 0, y: 0, opacity: 0 });
    }
    dotsRef.current = dots;

    function onMove(e: PointerEvent) {
      if (e.pointerType && e.pointerType !== "mouse") return;
      cursorRef.current = { x: e.clientX, y: e.clientY, active: true };
      if (rafRef.current == null) {
        rafRef.current = requestAnimationFrame(tick);
      }
    }

    function onLeave() {
      cursorRef.current.active = false;
    }

    function onVisibility() {
      if (document.hidden) {
        cursorRef.current.active = false;
        for (const d of dotsRef.current) {
          d.opacity = 0;
          d.el.style.opacity = "0";
        }
        if (rafRef.current != null) {
          cancelAnimationFrame(rafRef.current);
          rafRef.current = null;
        }
      }
    }

    function tick(now: number) {
      rafRef.current = null;
      if (document.hidden) return;

      const cursor = cursorRef.current;
      const dotsNow = dotsRef.current;
      if (!dotsNow.length) return;

      const last = lastRef.current;
      if (cursor.active) {
        if (!last || now - last.t > 12) {
          // Shift trail: newest at index 0
          for (let i = dotsNow.length - 1; i > 0; i--) {
            dotsNow[i].x = dotsNow[i - 1].x;
            dotsNow[i].y = dotsNow[i - 1].y;
            dotsNow[i].opacity = dotsNow[i - 1].opacity * 0.72;
          }
          dotsNow[0].x = cursor.x;
          dotsNow[0].y = cursor.y;
          dotsNow[0].opacity = 0.55;
          lastRef.current = { x: cursor.x, y: cursor.y, t: now };
        }
      } else {
        for (const d of dotsNow) {
          d.opacity *= 0.82;
        }
      }

      let anyVisible = false;
      for (let i = 0; i < dotsNow.length; i++) {
        const d = dotsNow[i];
        const size = 5 + (DOT_COUNT - i) * 0.55;
        const opacity = Math.max(0, d.opacity * (1 - i / (DOT_COUNT + 1)));
        if (opacity > 0.02) anyVisible = true;
        d.el.style.transform = `translate(${d.x - size / 2}px, ${d.y - size / 2}px)`;
        d.el.style.width = `${size}px`;
        d.el.style.height = `${size}px`;
        d.el.style.opacity = String(opacity);
      }

      if (cursor.active || anyVisible) {
        rafRef.current = requestAnimationFrame(tick);
      }
    }

    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerleave", onLeave);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerleave", onLeave);
      document.removeEventListener("visibilitychange", onVisibility);
      if (rafRef.current != null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      layer.replaceChildren();
      dotsRef.current = [];
      lastRef.current = null;
    };
  }, [enabled]);

  return (
    <div
      ref={layerRef}
      className="mouse-trail-layer"
      aria-hidden="true"
    />
  );
}
