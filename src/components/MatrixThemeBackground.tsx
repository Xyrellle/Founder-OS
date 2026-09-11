import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { useTheme } from "./ThemeProvider";

/**
 * Matrix Theme Preset background — classic green digital rain.
 * Programmatic columns via Array.from + CSS animations.
 * NO per-column RAF/canvas, NO Accent recolor (identity stays Matrix green).
 * XOR with Liquid Fluid (only mounts when preset === matrix).
 */
const GLYPHS =
  "ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜﾝ0123456789<>*+#";

function columnCount(width: number, reduced: boolean): number {
  if (width <= 480) return reduced ? 10 : 14;
  if (width <= 900) return reduced ? 16 : 22;
  return reduced ? 22 : 32;
}

export default function MatrixThemeBackground() {
  const { themePreset } = useTheme();
  const [reduced, setReduced] = useState(false);
  const [width, setWidth] = useState(() =>
    typeof window === "undefined" ? 1280 : window.innerWidth,
  );

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    function syncMq() {
      setReduced(mq.matches);
    }
    syncMq();
    mq.addEventListener("change", syncMq);
    return () => mq.removeEventListener("change", syncMq);
  }, []);

  useEffect(() => {
    function onResize() {
      setWidth(window.innerWidth);
    }
    window.addEventListener("resize", onResize, { passive: true });
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const cols = useMemo(() => {
    const n = columnCount(width, reduced);
    return Array.from({ length: n }, (_, i) => {
      const seed = (i * 17 + 29) % GLYPHS.length;
      const len = 12 + ((i * 5) % 10);
      const text = Array.from(
        { length: len },
        (_, j) => GLYPHS[(seed + j * 3) % GLYPHS.length]!,
      ).join("");
      const duration = 9 + ((i * 3) % 11);
      const delay = -((i * 1.37) % duration);
      const left = ((i + 0.5) / n) * 100;
      const opacity = 0.22 + ((i % 5) * 0.06);
      return { id: i, text, duration, delay, left, opacity };
    });
  }, [width, reduced]);

  if (themePreset !== "matrix") return null;

  return (
    <div
      className={`bg-effect-layer bg-effect-layer--matrix${
        reduced ? " is-static" : ""
      }`}
      aria-hidden="true"
      data-matrix="1"
    >
      <div className="matrix-rain-veil" />
      <div className="matrix-rain">
        {cols.map((col) => (
          <span
            key={col.id}
            className="matrix-rain-col"
            style={
              {
                left: `${col.left}%`,
                opacity: col.opacity,
                animationDuration: `${col.duration}s`,
                animationDelay: `${col.delay}s`,
                ["--matrix-col-shift"]: `${(col.id % 7) - 3}px`,
              } as CSSProperties
            }
          >
            {col.text}
          </span>
        ))}
      </div>
    </div>
  );
}
