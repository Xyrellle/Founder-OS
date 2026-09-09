import PremiumSwitch from "./PremiumSwitch";
import { useTheme } from "./ThemeProvider";

type ThemeToggleProps = {
  className?: string;
};

/** Top-bar appearance control — shared PremiumSwitch + ThemeProvider state. */
export default function ThemeToggle({ className }: ThemeToggleProps) {
  const { theme, toggleTheme } = useTheme();
  const isLight = theme === "light";

  return (
    <PremiumSwitch
      className={className}
      variant="theme"
      checked={isLight}
      onChange={() => toggleTheme()}
      aria-label={
        isLight ? "Switch to dark appearance" : "Switch to light appearance"
      }
      title={isLight ? "Light" : "Dark"}
    />
  );
}
