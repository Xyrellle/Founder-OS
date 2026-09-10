import { founderInitials } from "../lib/founderProfile";

type FounderAvatarProps = {
  displayName: string;
  /** When set, show photo (object-fit cover). Never show initials alongside image. */
  src?: string | null;
  size?: "sm" | "md" | "lg";
  className?: string;
  "aria-hidden"?: boolean | "true" | "false";
};

export default function FounderAvatar({
  displayName,
  src,
  size = "sm",
  className = "",
  "aria-hidden": ariaHidden = true,
}: FounderAvatarProps) {
  const initials = founderInitials(displayName);
  const showImage = Boolean(src);

  return (
    <span
      className={`founder-avatar founder-avatar--${size}${showImage ? " founder-avatar--photo" : ""}${className ? ` ${className}` : ""}`}
      aria-hidden={ariaHidden}
    >
      <span className="founder-avatar-ring" />
      {showImage ? (
        <img
          className="founder-avatar-img"
          src={src!}
          alt=""
          draggable={false}
        />
      ) : (
        <span className="founder-avatar-core">{initials}</span>
      )}
    </span>
  );
}
