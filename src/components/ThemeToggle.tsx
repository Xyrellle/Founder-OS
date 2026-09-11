import PremiumSwitch from "./PremiumSwitch";
import { useTheme } from "./ThemeProvider";
import { THEME_PRESETS } from "../lib/theme";

type ThemeToggleProps = {
  className?: string;
};

/** Top-bar appearance control — toggles Founder Dark ↔ Soft Light. */
export default function ThemeToggle({ className }: ThemeToggleProps) {
  const { theme, themePreset, toggleTheme } = useTheme();
  const isLight = theme === "light";

  return (
    <PremiumSwitch
      className={className}
      variant="theme"
      checked={isLight}
      onChange={() => toggleTheme()}
      aria-label={
        isLight ? "Switch to Founder Dark" : "Switch to Founder Soft Light"
      }
      title={
        themePreset === "liquid-fluid" || themePreset === "matrix"
          ? `${THEME_PRESETS[themePreset].label} · toggle Soft Light / Dark`
          : THEME_PRESETS[
              isLight ? "founder-soft-light" : "founder-dark"
            ].label
      }
    />
  );
}
