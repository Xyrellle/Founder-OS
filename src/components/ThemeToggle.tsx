import { useTheme } from "./ThemeProvider";

type ThemeToggleProps = {
  className?: string;
};

/** Compact cosmic-inspired dark/light switch (CSS-only orb). */
export default function ThemeToggle({ className }: ThemeToggleProps) {
  const { theme, toggleTheme } = useTheme();
  const isLight = theme === "light";

  return (
    <button
      type="button"
      className={`theme-toggle${className ? ` ${className}` : ""}`}
      role="switch"
      aria-checked={isLight}
      aria-label={isLight ? "Switch to dark appearance" : "Switch to light appearance"}
      title={isLight ? "Light" : "Dark"}
      onClick={toggleTheme}
    >
      <span className="theme-toggle-track" aria-hidden="true">
        <span className="theme-toggle-orb" />
      </span>
    </button>
  );
}
