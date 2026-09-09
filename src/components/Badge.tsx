import type { ReactNode } from "react";

type BadgeProps = {
  children: ReactNode;
  kind?: "default" | "attention" | "priority" | "lifecycle";
  value?: string;
};

export default function Badge({ children, kind = "default", value }: BadgeProps) {
  const className = [
    "badge",
    kind === "attention" ? "badge-attention" : "",
    kind === "priority" && value ? `badge-priority-${value}` : "",
    kind === "lifecycle" && value ? `badge-lifecycle-${value}` : "",
  ]
    .filter(Boolean)
    .join(" ");

  return <span className={className}>{children}</span>;
}
