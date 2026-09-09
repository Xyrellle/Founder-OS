import { useEffect, useRef, useState } from "react";

export type PremiumSwitchProps = {
  checked: boolean;
  onChange: (next: boolean) => void;
  /** Accessible name when no visible label is associated via aria-labelledby. */
  "aria-label"?: string;
  "aria-labelledby"?: string;
  "aria-describedby"?: string;
  id?: string;
  className?: string;
  disabled?: boolean;
  title?: string;
  /**
   * theme: moon↔sun orb (appearance).
   * plain: accent orb (generic prefs e.g. mouse trail).
   */
  variant?: "theme" | "plain";
};

/**
 * Shared Founder OS premium switch (~70×32).
 * Charcoal/emerald track; orb slides + rotates; sparkle only on transition.
 */
export default function PremiumSwitch({
  checked,
  onChange,
  id,
  className,
  disabled,
  title,
  variant = "plain",
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  "aria-describedby": ariaDescribedBy,
}: PremiumSwitchProps) {
  const [sparkle, setSparkle] = useState(false);
  const mounted = useRef(false);
  const sparkleTimer = useRef<number | null>(null);

  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    if (typeof matchMedia !== "undefined" &&
        matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }
    setSparkle(true);
    if (sparkleTimer.current != null) window.clearTimeout(sparkleTimer.current);
    sparkleTimer.current = window.setTimeout(() => {
      setSparkle(false);
      sparkleTimer.current = null;
    }, 420);
    return () => {
      if (sparkleTimer.current != null) {
        window.clearTimeout(sparkleTimer.current);
        sparkleTimer.current = null;
      }
    };
  }, [checked]);

  return (
    <button
      type="button"
      id={id}
      className={`premium-switch premium-switch--${variant}${
        sparkle ? " is-sparkling" : ""
      }${className ? ` ${className}` : ""}`}
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
      aria-describedby={ariaDescribedBy}
      title={title}
      disabled={disabled}
      onClick={() => {
        if (!disabled) onChange(!checked);
      }}
    >
      <span className="premium-switch-track" aria-hidden="true">
        <span className="premium-switch-glow" />
        <span className="premium-switch-orb">
          {variant === "theme" ? (
            <>
              <span className="premium-switch-icon premium-switch-icon--moon">
                <svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor">
                  <path d="M21 14.5A8.5 8.5 0 0 1 9.5 3 7 7 0 1 0 21 14.5z" />
                </svg>
              </span>
              <span className="premium-switch-icon premium-switch-icon--sun">
                <svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor">
                  <circle cx="12" cy="12" r="4" />
                  <path
                    d="M12 2v2.5M12 19.5V22M4.93 4.93l1.77 1.77M17.3 17.3l1.77 1.77M2 12h2.5M19.5 12H22M4.93 19.07l1.77-1.77M17.3 6.7l1.77-1.77"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.75"
                    strokeLinecap="round"
                  />
                </svg>
              </span>
            </>
          ) : null}
        </span>
        <span className="premium-switch-sparkle" />
      </span>
    </button>
  );
}
