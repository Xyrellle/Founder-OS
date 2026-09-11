import { useId, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import {
  Database,
  FolderKanban,
  LogOut,
  Sparkles,
  UserRound,
} from "lucide-react";
import { downloadBackup } from "../lib/api";
import AppearanceSettings from "../components/AppearanceSettings";
import FounderAvatar from "../components/FounderAvatar";
import { logoutViaAccess } from "../components/IdentityMenu";
import PremiumSwitch from "../components/PremiumSwitch";
import { useFounderProfile } from "../components/FounderProfileProvider";
import {
  parseAiAssistPreference,
  persistAiAssistPreference,
  readStoredAiAssistPreference,
  type AiAssistPreference,
} from "../lib/ai";

function SettingsHeading({
  icon,
  children,
}: {
  icon: ReactNode;
  children: ReactNode;
}) {
  return (
    <h2 className="settings-heading">
      <span className="settings-heading-icon" aria-hidden="true">
        {icon}
      </span>
      <span>{children}</span>
    </h2>
  );
}

export default function SettingsPage() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [doneAt, setDoneAt] = useState<string | null>(null);

  const { profile, avatarSrc } = useFounderProfile();
  const [aiPref, setAiPref] = useState<AiAssistPreference>(() =>
    typeof window === "undefined" ? "on" : readStoredAiAssistPreference(),
  );

  const aiLabelId = useId();
  const aiDescId = useId();

  const displayName = profile?.display_name?.trim() || "Founder";
  const roleTitle = profile?.role_title?.trim() || "";

  async function onExport() {
    setBusy(true);
    setError(null);
    try {
      await downloadBackup();
      setDoneAt(new Date().toLocaleTimeString());
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Export failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Settings</h1>
          <p className="page-subtitle">
            Appearance, profile, projects, and account.
          </p>
        </div>
      </div>

      <div className="settings-grid">
        <AppearanceSettings className="settings-card--appearance accent-neon-surface" />

        <section className="card settings-card glass-panel panel-card accent-neon-surface">
          <SettingsHeading icon={<Sparkles size={18} strokeWidth={2} />}>
            AI Assist
          </SettingsHeading>
          <ul className="settings-rows">
            <li className="settings-row">
              <div className="settings-row-copy">
                <div id={aiLabelId} className="settings-row-title">
                  Show AI Assist
                </div>
                <p id={aiDescId} className="settings-row-desc muted">
                  Optional ✦ helper in the top bar and on project pages. Off
                  hides both. Never runs until you click. Saved on this device.
                </p>
                <p
                  className="settings-row-desc muted"
                  style={{ marginTop: "0.55rem" }}
                >
                  Automatic · Free only. Cloudflare preferred; external
                  fallbacks may receive project context when needed.
                </p>
              </div>
              <PremiumSwitch
                variant="plain"
                checked={aiPref === "on"}
                onChange={(next) => {
                  const value = parseAiAssistPreference(next ? "on" : "off");
                  setAiPref(value);
                  persistAiAssistPreference(value);
                  window.dispatchEvent(
                    new Event("founder-os-ai-assist-change"),
                  );
                }}
                aria-labelledby={aiLabelId}
                aria-describedby={aiDescId}
                aria-label={
                  aiPref === "on"
                    ? "Turn off AI Assist"
                    : "Turn on AI Assist"
                }
                title={aiPref === "on" ? "AI Assist on" : "AI Assist off"}
              />
            </li>
          </ul>
        </section>

        <section className="card settings-card glass-panel panel-card accent-neon-surface">
          <SettingsHeading icon={<UserRound size={18} strokeWidth={2} />}>
            Profile
          </SettingsHeading>
          <div className="settings-profile-preview">
            <FounderAvatar displayName={displayName} src={avatarSrc} size="md" />
            <div className="settings-profile-meta">
              <div className="settings-profile-name">{displayName}</div>
              <div className="muted settings-profile-role">
                {roleTitle || "Private founder"}
              </div>
            </div>
          </div>
          <p className="settings-inline-action">
            <Link to="/profile" className="settings-archive-link">
              Open Profile
            </Link>
          </p>
        </section>

        <section className="card settings-card glass-panel panel-card accent-neon-surface">
          <SettingsHeading icon={<FolderKanban size={18} strokeWidth={2} />}>
            Projects
          </SettingsHeading>
          <p className="settings-row-desc muted" style={{ marginTop: 0 }}>
            Browse finished work kept out of the active library.
          </p>
          <p className="settings-inline-action">
            <Link to="/projects" className="settings-archive-link">
              View archived
            </Link>
          </p>
        </section>

        <section className="card settings-card glass-panel panel-card accent-neon-surface">
          <SettingsHeading icon={<Database size={18} strokeWidth={2} />}>
            Data &amp; Backup
          </SettingsHeading>
          <div className="settings-row settings-row--stack">
            <div className="settings-row-copy">
              <div className="settings-row-title">Export My Data</div>
              <p className="settings-row-desc muted">
                Download a backup of your profile, projects, tasks, notes,
                labels, and updates. Media keys only — no image blobs.
              </p>
            </div>
            <div className="settings-row-control settings-row-control--start">
              {error ? <div className="error-banner">{error}</div> : null}
              <button
                type="button"
                className="btn btn-primary"
                disabled={busy}
                onClick={() => void onExport()}
              >
                {busy ? "Exporting…" : "Export My Data"}
              </button>
              {doneAt ? (
                <p
                  className="muted"
                  style={{ marginTop: "0.5rem", marginBottom: 0 }}
                >
                  Download started at {doneAt}
                </p>
              ) : null}
            </div>
          </div>
        
          <div className="settings-row settings-row--stack" style={{ marginTop: "1rem" }}>
            <div className="settings-row-copy">
              <div className="settings-row-title">Trash</div>
              <p className="settings-row-desc muted">
                Soft-deleted notes, tasks, and projects. Archive is separate.
                Also via Command Palette.
              </p>
            </div>
            <div className="settings-row-control settings-row-control--start">
              <Link to="/trash" className="btn">
                Open Trash
              </Link>
            </div>
          </div>
</section>

        <section className="card settings-card glass-panel panel-card settings-card--account accent-neon-surface">
          <SettingsHeading icon={<LogOut size={18} strokeWidth={2} />}>
            Account
          </SettingsHeading>
          <p className="settings-row-desc muted" style={{ marginTop: 0 }}>
            End your Cloudflare Access session on this device.
          </p>
          <button
            type="button"
            className="btn settings-logout-btn"
            onClick={() => logoutViaAccess()}
          >
            Log out
          </button>
        </section>
      </div>
    </>
  );
}
