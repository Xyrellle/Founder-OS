import type { ButtonHTMLAttributes, ReactNode } from "react";

type IconActionButtonProps = Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  "children" | "className"
> & {
  label: string;
  icon: ReactNode;
  className?: string;
  /** Visual variant — default neutral chrome */
  variant?: "default" | "primary" | "resume" | "danger";
};

/**
 * Compact icon-only action with delayed premium tooltip (hover + keyboard focus).
 * aria-label is always set from `label`. Native title is an optional fallback.
 */
export default function IconActionButton({
  label,
  icon,
  className = "",
  variant = "default",
  type = "button",
  disabled,
  ...rest
}: IconActionButtonProps) {
  const variantClass =
    variant === "primary"
      ? " icon-action--primary"
      : variant === "resume"
        ? " icon-action--resume"
        : variant === "danger"
          ? " icon-action--danger"
          : "";

  return (
    <button
      type={type}
      className={`icon-action${variantClass}${className ? ` ${className}` : ""}`}
      aria-label={label}
      title={label}
      data-tooltip={label}
      disabled={disabled}
      {...rest}
    >
      <span className="icon-action-glyph" aria-hidden="true">
        {icon}
      </span>
      <span className="icon-action-tooltip" role="tooltip" aria-hidden="true">
        {label}
      </span>
    </button>
  );
}
