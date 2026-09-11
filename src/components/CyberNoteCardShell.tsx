import { motion } from "framer-motion";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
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

/**
 * Cyber Notes card shell — subtle 3D tilt / glare / HUD via CSS vars.
 * Fine-pointer only; only the hovered card gets rich interaction.
 * No per-card RAF/canvas; no gyroscope. Reduced-motion + touch = static cyber.
 * Preserves Framer Motion shared-layout via layoutId.
 */
export default function CyberNoteCardShell({
  className = "",
  style,
  children,
  onActivate,
  layoutId,
  "data-note-appearance": appearance,
}: CyberNoteCardShellProps) {
  const ref = useRef<HTMLElement | null>(null);
  const [finePointer, setFinePointer] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [active, setActive] = useState(false);

  useEffect(() => {
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    const motionMq = window.matchMedia("(prefers-reduced-motion: reduce)");
    function sync() {
      setFinePointer(fine.matches);
      setReduced(motionMq.matches);
    }
    sync();
    fine.addEventListener("change", sync);
    motionMq.addEventListener("change", sync);
    return () => {
      fine.removeEventListener("change", sync);
      motionMq.removeEventListener("change", sync);
    };
  }, []);

  const rich = finePointer && !reduced;

  const resetTilt = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    el.style.setProperty("--tilt-x", "0deg");
    el.style.setProperty("--tilt-y", "0deg");
    el.style.setProperty("--glare-x", "50%");
    el.style.setProperty("--glare-y", "50%");
    el.style.setProperty("--glare-o", "0");
    setActive(false);
  }, []);

  const onPointerMove = useCallback(
    (e: ReactPointerEvent<HTMLElement>) => {
      if (!rich) return;
      if (e.pointerType && e.pointerType !== "mouse") return;
      const el = ref.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const px = (e.clientX - rect.left) / Math.max(1, rect.width);
      const py = (e.clientY - rect.top) / Math.max(1, rect.height);
      const tiltY = (px - 0.5) * 10; // ±5°
      const tiltX = (0.5 - py) * 10;
      el.style.setProperty("--tilt-x", `${tiltX.toFixed(2)}deg`);
      el.style.setProperty("--tilt-y", `${tiltY.toFixed(2)}deg`);
      el.style.setProperty("--glare-x", `${(px * 100).toFixed(1)}%`);
      el.style.setProperty("--glare-y", `${(py * 100).toFixed(1)}%`);
      el.style.setProperty("--glare-o", "0.55");
      setActive(true);
    },
    [rich],
  );

  function onKeyDown(e: KeyboardEvent<HTMLElement>) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onActivate();
    }
  }

  return (
    <motion.article
      ref={ref as never}
      layoutId={layoutId}
      className={`keep-note-card glass-panel accent-neon-surface cyber-note-card${
        rich ? " cyber-note-card--tilt" : " cyber-note-card--static"
      }${active ? " is-cyber-hot" : ""}${className ? ` ${className}` : ""}`}
      data-note-appearance={appearance}
      style={
        {
          "--tilt-x": "0deg",
          "--tilt-y": "0deg",
          "--glare-x": "50%",
          "--glare-y": "50%",
          "--glare-o": "0",
          ...style,
        } as CSSProperties
      }
      role="button"
      tabIndex={0}
      onClick={onActivate}
      onKeyDown={onKeyDown}
      onPointerMove={onPointerMove}
      onPointerLeave={resetTilt}
      onPointerCancel={resetTilt}
    >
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
    </motion.article>
  );
}
