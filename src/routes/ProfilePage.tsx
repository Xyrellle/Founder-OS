import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import FounderAvatar from "../components/FounderAvatar";
import { useFounderProfile } from "../components/FounderProfileProvider";
import {
  deleteProfileAvatar,
  uploadProfileAvatar,
} from "../lib/api";
import MediaCropModal from "../components/MediaCropModal";

export default function ProfilePage() {
  const { profile, loading, error, save, setProfile, avatarSrc } =
    useFounderProfile();
  const [editing, setEditing] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [roleTitle, setRoleTitle] = useState("");
  const [shortBio, setShortBio] = useState("");
  const [saving, setSaving] = useState(false);
  const [mediaBusy, setMediaBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [savedFlash, setSavedFlash] = useState(false);
  const [cropUrl, setCropUrl] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const formId = useId();

  useEffect(() => {
    if (!profile || editing) return;
    setDisplayName(profile.display_name);
    setRoleTitle(profile.role_title);
    setShortBio(profile.short_bio);
  }, [profile, editing]);

  useEffect(() => {
    if (!savedFlash) return;
    const t = window.setTimeout(() => setSavedFlash(false), 2200);
    return () => window.clearTimeout(t);
  }, [savedFlash]);

  function startEdit() {
    if (!profile) return;
    setDisplayName(profile.display_name);
    setRoleTitle(profile.role_title);
    setShortBio(profile.short_bio);
    setFormError(null);
    setEditing(true);
  }

  function cancelEdit() {
    if (profile) {
      setDisplayName(profile.display_name);
      setRoleTitle(profile.role_title);
      setShortBio(profile.short_bio);
    }
    setFormError(null);
    setEditing(false);
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      await save({
        display_name: displayName,
        role_title: roleTitle,
        short_bio: shortBio,
      });
      setEditing(false);
      setSavedFlash(true);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  function onPickPhoto(file: File | null) {
    if (!file) return;
    setFormError(null);
    const url = URL.createObjectURL(file);
    setCropUrl(url);
    if (fileRef.current) fileRef.current.value = "";
  }

  async function onRemovePhoto() {
    setMediaBusy(true);
    setFormError(null);
    try {
      const next = await deleteProfileAvatar();
      setProfile(next);
      setSavedFlash(true);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Remove failed");
    } finally {
      setMediaBusy(false);
    }
  }

  const name = profile?.display_name?.trim() || "Founder";
  const role = profile?.role_title?.trim() || "";
  const bio = profile?.short_bio?.trim() || "";
  const hasPhoto = Boolean(profile?.avatar_object_key);

  return (
    <div className="profile-page">
      <section className="profile-hero glass-panel" aria-labelledby="profile-hero-title">
        <div className="profile-hero-main">
          <div className="profile-hero-avatar-block">
            <FounderAvatar displayName={name} src={avatarSrc} size="lg" />
            <div className="profile-photo-actions">
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                id={`${formId}-photo`}
                disabled={mediaBusy}
                onChange={(e) => void onPickPhoto(e.target.files?.[0] ?? null)}
              />
              <label htmlFor={`${formId}-photo`} className="btn btn-sm profile-photo-btn">
                {mediaBusy ? "Working…" : hasPhoto ? "Replace" : "Upload"}
              </label>
              {hasPhoto ? (
                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={mediaBusy}
                  onClick={() => void onRemovePhoto()}
                >
                  Remove
                </button>
              ) : null}
            </div>
          </div>
          <div className="profile-hero-copy">
            <p className="profile-kicker">PRIVATE FOUNDER PROFILE</p>
            <h1 id="profile-hero-title" className="profile-hero-name">
              {name}
            </h1>
            {role ? <p className="profile-hero-role">{role}</p> : null}
            {bio ? <p className="profile-hero-bio">{bio}</p> : (
              <p className="profile-hero-bio muted">No short bio yet.</p>
            )}
          </div>
        </div>
        <div className="profile-hero-actions">
          {!editing ? (
            <button type="button" className="btn btn-primary" onClick={startEdit}>
              Edit
            </button>
          ) : null}
          {savedFlash ? (
            <span className="profile-saved" role="status">
              Saved
            </span>
          ) : null}
        </div>
      </section>

      {loading && !profile ? (
        <p className="muted">Loading profile…</p>
      ) : null}
      {error && !profile ? <div className="error-banner">{error}</div> : null}
      {formError ? <div className="error-banner">{formError}</div> : null}

      {!editing ? (
        <section className="card panel-card profile-details" aria-label="Profile details">
          <h2 className="profile-section-title">Details</h2>
          <dl className="kv-list profile-kv">
            <div>
              <dt>Call you</dt>
              <dd>{name}</dd>
            </div>
            <div>
              <dt>Role</dt>
              <dd>{role || "—"}</dd>
            </div>
            <div>
              <dt>About me</dt>
              <dd className="profile-kv-bio">{bio || "—"}</dd>
            </div>
          </dl>
        </section>
      ) : (
        <section className="card panel-card profile-edit" aria-label="Edit profile">
          <h2 className="profile-section-title" id={`${formId}-title`}>
            Edit profile
          </h2>
          <form className="form-grid profile-form" onSubmit={(e) => void onSubmit(e)}>
            <label className="field">
              <span className="field-label">Call you</span>
              <input
                className="input"
                name="display_name"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                maxLength={60}
                required
                autoComplete="nickname"
                aria-describedby={`${formId}-name-hint`}
              />
              <span id={`${formId}-name-hint`} className="field-hint muted">
                1–60 characters
              </span>
            </label>
            <label className="field">
              <span className="field-label">Role</span>
              <input
                className="input"
                name="role_title"
                value={roleTitle}
                onChange={(e) => setRoleTitle(e.target.value)}
                maxLength={80}
                autoComplete="organization-title"
                aria-describedby={`${formId}-role-hint`}
              />
              <span id={`${formId}-role-hint`} className="field-hint muted">
                Optional · up to 80 characters
              </span>
            </label>
            <label className="field">
              <span className="field-label">About me / Bio</span>
              <textarea
                className="input textarea"
                name="short_bio"
                value={shortBio}
                onChange={(e) => setShortBio(e.target.value)}
                maxLength={280}
                rows={4}
                aria-describedby={`${formId}-bio-hint`}
              />
              <span id={`${formId}-bio-hint`} className="field-hint muted">
                Optional · {shortBio.trim().length}/280
              </span>
            </label>
            <div className="form-actions profile-form-actions">
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? "Saving…" : "Save"}
              </button>
              <button
                type="button"
                className="btn"
                disabled={saving}
                onClick={cancelEdit}
              >
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}
      {cropUrl ? (
        <MediaCropModal
          open
          title="Crop profile photo"
          imageUrl={cropUrl}
          mode="square"
          confirmLabel="Save photo"
          onCancel={() => {
            URL.revokeObjectURL(cropUrl);
            setCropUrl(null);
          }}
          onConfirm={async ({ blob }) => {
            if (!blob) return;
            setMediaBusy(true);
            setFormError(null);
            try {
              const next = await uploadProfileAvatar(blob);
              setProfile(next);
              setSavedFlash(true);
              URL.revokeObjectURL(cropUrl);
              setCropUrl(null);
            } catch (err) {
              setFormError(
                err instanceof Error ? err.message : "Upload failed",
              );
            } finally {
              setMediaBusy(false);
            }
          }}
        />
      ) : null}
    </div>
  );
}
