import { useEffect, useId, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import FounderAvatar from "./FounderAvatar";
import { useFounderProfile } from "./FounderProfileProvider";
import { timeGreeting } from "../lib/founderProfile";

/** Official Cloudflare Access logout — navigate to Access logout path. */
export function logoutViaAccess(): void {
  window.location.assign("/cdn-cgi/access/logout");
}

export default function IdentityMenu() {
  const { profile, avatarSrc } = useFounderProfile();
  const displayName = profile?.display_name?.trim() || "Founder";
  const roleTitle = profile?.role_title?.trim() || "";
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const menuId = useId();
  const navigate = useNavigate();
  const greeting = timeGreeting();

  useEffect(() => {
    if (!open) return;

    function onPointerDown(e: PointerEvent) {
      const root = rootRef.current;
      if (!root) return;
      if (e.target instanceof Node && !root.contains(e.target)) {
        setOpen(false);
      }
    }

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        setOpen(false);
      }
    }

    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  function go(path: string) {
    setOpen(false);
    navigate(path);
  }

  return (
    <div className="identity-menu" ref={rootRef}>
      <button
        type="button"
        className="topbar-identity identity-menu-trigger"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        title={displayName}
        onClick={() => setOpen((v) => !v)}
      >
        <FounderAvatar displayName={displayName} src={avatarSrc} size="sm" />
        <span className="topbar-identity-text">
          <span className="topbar-greet">{greeting},</span>{" "}
          <strong>{displayName}</strong>
        </span>
      </button>

      {open ? (
        <div
          id={menuId}
          className="identity-dropdown glass-panel"
          role="menu"
          aria-label="Founder identity"
        >
          <div className="identity-dropdown-head" role="presentation">
            <FounderAvatar displayName={displayName} src={avatarSrc} size="md" />
            <div className="identity-dropdown-meta">
              <div className="identity-dropdown-name">{displayName}</div>
              <div className="identity-dropdown-role muted">
                {roleTitle || "Private founder"}
              </div>
            </div>
          </div>
          <div className="identity-dropdown-divider" role="separator" />
          <button
            type="button"
            className="identity-dropdown-item"
            role="menuitem"
            onClick={() => go("/profile")}
          >
            Profile
          </button>
          <button
            type="button"
            className="identity-dropdown-item"
            role="menuitem"
            onClick={() => go("/appearance")}
          >
            Appearance
          </button>
          <button
            type="button"
            className="identity-dropdown-item"
            role="menuitem"
            onClick={() => go("/settings")}
          >
            Settings
          </button>
          <div className="identity-dropdown-divider" role="separator" />
          <button
            type="button"
            className="identity-dropdown-item identity-dropdown-item--logout"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              logoutViaAccess();
            }}
          >
            Log out
          </button>
        </div>
      ) : null}
    </div>
  );
}
