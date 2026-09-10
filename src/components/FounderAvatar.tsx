import { founderInitials } from "../lib/founderProfile";

type FounderAvatarProps = {
  displayName: string;
  size?: "sm" | "md" | "lg";
  className?: string;
  "aria-hidden"?: boolean | "true" | "false";
};

export default function FounderAvatar({
  displayName,
  size = "sm",
  className = "",
  "aria-hidden": ariaHidden = true,
}: FounderAvatarProps) {
  const initials = founderInitials(displayName);
  return (
    <span
      className={`founder-avatar founder-avatar--${size}${className ? ` ${className}` : ""}`}
      aria-hidden={ariaHidden}
    >
      <span className="founder-avatar-ring" />
      <span className="founder-avatar-core">{initials}</span>
    </span>
  );
}
