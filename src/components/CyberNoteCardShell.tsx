import { motion } from "framer-motion";
import {
  useCallback,
  useEffect,
  useRef,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";

type CyberNoteCardShellProps = {
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
  onActivate: () => void;
  layoutId?: string;
  "data-note-appearance"?: string;
};

const TILT_MAX = 5; // ±5°

/**
 * Cyber Notes card shell — subtle 3D tilt / glare / HUD via CSS vars.
 * Fine-pointer only; only the hovered card gets rich interaction.
 * No per-card RAF/canvas; no gyroscope. Reduced-motion + touch = static cyber.
 *
 * Root-cause fix: tilt/glare CSS vars + hot class are written ONLY via the DOM
 * (never React style/state on pointermove). Rerenders previously reset
 * `--tilt-*` because they lived in the React `style` prop alongside setActive.
 * Transform lives on an inner plane so Framer layoutId cannot overwrite tilt.
 */
export default function CyberNoteCardShell({
  className = "",
  style,
  children,
  onActivate,
  layoutId,
  "data-note-appearance": appearance,
}: CyberNoteCardShellProps) {
  const articleRef = useRef<HTMLElement | null>(null);
  const planeRef = useRef<HTMLDivElement | null>(null);
  const richRef = useRef(false);
  const hotRef = useRef(false);

  const resetTiltDom = useCallback(() => {
    const plane = planeRef.current;
    const el = articleRef.current;
    if (plane) {
      plane.style.setProperty("--tilt-x", "0deg");
      plane.style.setProperty("--tilt-y", "0deg");
      plane.style.setProperty("--glare-x", "50%");
      plane.style.setProperty("--glare-y", "50%");
      plane.style.setProperty("--glare-o", "0");
    }
    if (el && hotRef.current) {
      el.classList.remove("is-cyber-hot");
      hotRef.current = false;
    }
  }, []);

  useEffect(() => {
    const plane = planeRef.current;
    if (plane) {
      plane.style.setProperty("--tilt-x", "0deg");
      plane.style.setProperty("--tilt-y", "0deg");
      plane.style.setProperty("--glare-x", "50%");
      plane.style.setProperty("--glare-y", "50%");
      plane.style.setProperty("--glare-o", "0");
    }

    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    const motionMq = window.matchMedia("(prefers-reduced-motion: reduce)");
    function sync() {
      const rich = fine.matches && !motionMq.matches;
      richRef.current = rich;
      const el = articleRef.current;
      if (!el) return;
      el.classList.toggle("cyber-note-card--tilt", rich);
      el.classList.toggle("cyber-note-card--static", !rich);
      if (!rich) resetTiltDom();
    }
    sync();
    fine.addEventListener("change", sync);
    motionMq.addEventListener("change", sync);
    return () => {
      fine.removeEventListener("change", sync);
      motionMq.removeEventListener("change", sync);
    };
  }, [resetTiltDom]);

  const onPointerEnter = useCallback((e: ReactPointerEvent<HTMLElement>) => {
    if (!richRef.current) return;
    if (e.pointerType && e.pointerType !== "mouse") return;
    const el = articleRef.current;
    if (!el) return;
    if (!hotRef.current) {
      el.classList.add("is-cyber-hot");
      hotRef.current = true;
    }
  }, []);

  const onPointerMove = useCallback((e: ReactPointerEvent<HTMLElement>) => {
    if (!richRef.current) return;
    if (e.pointerType && e.pointerType !== "mouse") return;
    const plane = planeRef.current;
    const el = articleRef.current;
    if (!plane || !el) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / Math.max(1, rect.width);
    const py = (e.clientY - rect.top) / Math.max(1, rect.height);
    const tiltY = (px - 0.5) * (TILT_MAX * 2);
    const tiltX = (0.5 - py) * (TILT_MAX * 2);
    plane.style.setProperty("--tilt-x", `${tiltX.toFixed(2)}deg`);
    plane.style.setProperty("--tilt-y", `${tiltY.toFixed(2)}deg`);
    plane.style.setProperty("--glare-x", `${(px * 100).toFixed(1)}%`);
    plane.style.setProperty("--glare-y", `${(py * 100).toFixed(1)}%`);
    plane.style.setProperty("--glare-o", "0.55");
    if (!hotRef.current) {
      el.classList.add("is-cyber-hot");
      hotRef.current = true;
    }
  }, []);

  function onKeyDown(e: KeyboardEvent<HTMLElement>) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onActivate();
    }
  }

  return (
    <motion.article
      ref={articleRef as never}
      layoutId={layoutId}
      className={`keep-note-card glass-panel accent-neon-surface cyber-note-card cyber-note-card--static${
        className ? ` ${className}` : ""
      }`}
      data-note-appearance={appearance}
      style={style}
      role="button"
      tabIndex={0}
      onClick={onActivate}
      onKeyDown={onKeyDown}
      onPointerEnter={onPointerEnter}
      onPointerMove={onPointerMove}
      onPointerLeave={resetTiltDom}
      onPointerCancel={resetTiltDom}
    >
      <div ref={planeRef} className="cyber-note-tilt-plane">
        <span className="cyber-note-hud" aria-hidden="true">
          <i className="cyber-note-corner cyber-note-corner--tl" />
          <i className="cyber-note-corner cyber-note-corner--tr" />
          <i className="cyber-note-corner cyber-note-corner--bl" />
          <i className="cyber-note-corner cyber-note-corner--br" />
          <i className="cyber-note-scan" />
          <i className="cyber-note-lines" />
          <i className="cyber-note-glare" />
          <i className="cyber-note-particles" />
        </span>
        <div className="cyber-note-content">{children}</div>
      </div>
    </motion.article>
  );
}
