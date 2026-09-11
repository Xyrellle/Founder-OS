import { useEffect, useState } from "react";
import { useAppearance } from "./AppearanceProvider";

/**
 * Lightweight Liquid Fluid overlay — CSS blurs + slow drift.
 * Decision: independent CSS/rAF-free layer instead of Framer-like WebGL cost.
 * pointer-events: none; does not replace the background image.
 */
export default function BackgroundEffectLayer() {
  const { backgroundEffect } = useAppearance();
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

  if (backgroundEffect !== "liquid-fluid" || reduced) return null;

  return (
    <div className="bg-effect-layer bg-effect-layer--liquid-fluid" aria-hidden="true">
      <span className="bg-effect-blob bg-effect-blob--a" />
      <span className="bg-effect-blob bg-effect-blob--b" />
      <span className="bg-effect-blob bg-effect-blob--c" />
    </div>
  );
}
