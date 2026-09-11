import { useId, useMemo, useRef, useState } from "react";
import {
  deleteProfileBackground,
  uploadProfileBackground,
} from "../lib/api";
import {
  ACCENT_PRESET_ORDER,
  ACCENT_PRESETS,
  normalizeHex,
} from "../lib/appearance";
import { prepareBackgroundImageForUpload } from "../lib/mediaUpload";
import {
  MOUSE_TRAIL_PRESETS,
  type MouseTrailPreset,
} from "../lib/mouseTrail";
import ColorSwatchGroup from "./ColorSwatchGroup";
import PremiumSwitch from "./PremiumSwitch";
import { useAppearance } from "./AppearanceProvider";
import { useFounderProfile } from "./FounderProfileProvider";
import { useMouseTrail } from "./MouseTrailProvider";
import { useTheme } from "./ThemeProvider";

type AppearanceSettingsProps = {
  /** When true, wrap in a settings card with heading (default). */
  showHeading?: boolean;
  className?: string;
};

function matchingPresetId(
  hex: string,
  presets: Record<string, { hex: string }>,
): string | null {
  const n = normalizeHex(hex);
  if (!n) return null;
  for (const [id, meta] of Object.entries(presets)) {
    if (meta.hex.toLowerCase() === n) return id;
  }
  return null;
}

/**
 * Shared Appearance panel: Theme, Background, Accent, Mouse Trail.
 * Used by `/appearance` and `/settings` — single source of logic.
 */
export default function AppearanceSettings({
  showHeading = true,
  className = "",
}: AppearanceSettingsProps) {
  const [bgBusy, setBgBusy] = useState(false);
  const [bgError, setBgError] = useState<string | null>(null);
  const bgInputRef = useRef<HTMLInputElement | null>(null);

  const { theme, toggleTheme } = useTheme();
  const {
    preference: trailPref,
    setPreference: setTrailPref,
    environmentOk: trailEnvOk,
    colorMode: trailColorMode,
    preset: trailPreset,
    customColor: trailCustom,
    setColorMode: setTrailColorMode,
    setPreset: setTrailPreset,
    setCustomColor: setTrailCustom,
    resetColor: resetTrailColor,
  } = useMouseTrail();
  const {
    backgroundMode,
    setBackgroundMode,
    backgroundSrc,
    accentMode,
    accentColor,
    setAccentMode,
    setAccentColor,
    resetAccent,
  } = useAppearance();
  const { profile, setProfile } = useFounderProfile();

  const themeLabelId = useId();
  const themeDescId = useId();
  const bgLabelId = useId();
  const accentLabelId = useId();
  const trailLabelId = useId();
  const trailDescId = useId();
  const trailColorLabelId = useId();

  const isLight = theme === "light";
  const trailOn = trailPref === "on";
  const trailDisabled = !trailEnvOk;
  const hasCustomBg = Boolean(profile?.background_object_key);

  const accentOptions = useMemo(
    () =>
      ACCENT_PRESET_ORDER.map((id) => ({
        id,
        label: ACCENT_PRESETS[id].label,
        hex: ACCENT_PRESETS[id].hex,
      })),
    [],
  );

  const trailOptions = useMemo(
    () =>
      (Object.keys(MOUSE_TRAIL_PRESETS) as MouseTrailPreset[]).map((id) => ({
        id,
        label: MOUSE_TRAIL_PRESETS[id].label,
        hex: MOUSE_TRAIL_PRESETS[id].hex,
      })),
    [],
  );

  const accentMatch = matchingPresetId(accentColor, ACCENT_PRESETS);
  const accentSelectedId =
    accentMode === "custom" ? accentMatch : null;
  const accentCustomActive =
    accentMode === "custom" && !accentMatch;

  const trailMatch = matchingPresetId(trailCustom, MOUSE_TRAIL_PRESETS);
  const trailSelectedId =
    trailColorMode === "preset"
      ? trailPreset
      : trailColorMode === "custom"
        ? trailMatch
        : null;
  const trailCustomActive =
    trailColorMode === "custom" && !trailMatch;

  async function onBackgroundFile(file: File | null) {
    if (!file) return;
    setBgBusy(true);
    setBgError(null);
    try {
      const blob = await prepareBackgroundImageForUpload(file);
      const next = await uploadProfileBackground(blob);
      setProfile(next);
      setBackgroundMode("custom");
    } catch (err: unknown) {
      setBgError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setBgBusy(false);
      if (bgInputRef.current) bgInputRef.current.value = "";
    }
  }

  async function onResetBackground() {
    setBgBusy(true);
    setBgError(null);
    try {
      if (hasCustomBg) {
        const next = await deleteProfileBackground();
        setProfile(next);
      }
      setBackgroundMode("default");
    } catch (err: unknown) {
      setBgError(err instanceof Error ? err.message : "Reset failed");
    } finally {
      setBgBusy(false);
    }
  }

  const body = (
    <ul className="settings-rows appearance-settings-rows">
      <li className="settings-row">
        <div className="settings-row-copy">
          <div id={themeLabelId} className="settings-row-title">
            Theme
          </div>
          <p id={themeDescId} className="settings-row-desc muted">
            {isLight ? "Light" : "Dark"}. Saved on this device.
          </p>
        </div>
        <PremiumSwitch
          variant="theme"
          checked={isLight}
          onChange={() => toggleTheme()}
          aria-labelledby={themeLabelId}
          aria-describedby={themeDescId}
          aria-label={
            isLight
              ? "Switch to dark appearance"
              : "Switch to light appearance"
          }
          title={isLight ? "Light" : "Dark"}
        />
      </li>

      <li className="settings-row settings-row--stack settings-row--compact-controls">
        <div className="settings-row-copy">
          <div id={bgLabelId} className="settings-row-title">
            Background
          </div>
          <p className="settings-row-desc muted">
            Default theme art or a private custom image (JPEG/PNG/WebP).
          </p>
        </div>
        <div
          className="settings-appearance-sub"
          role="group"
          aria-labelledby={bgLabelId}
        >
          <button
            type="button"
            className={`settings-chip${backgroundMode === "default" ? " is-active" : ""}`}
            aria-pressed={backgroundMode === "default"}
            onClick={() => setBackgroundMode("default")}
          >
            Default
          </button>
          <button
            type="button"
            className={`settings-chip${backgroundMode === "custom" ? " is-active" : ""}`}
            aria-pressed={backgroundMode === "custom"}
            disabled={!hasCustomBg}
            onClick={() => hasCustomBg && setBackgroundMode("custom")}
          >
            Custom
          </button>
          <button
            type="button"
            className="settings-chip"
            disabled={bgBusy}
            onClick={() => bgInputRef.current?.click()}
          >
            {hasCustomBg ? "Replace" : "Upload"}
          </button>
          <button
            type="button"
            className="settings-chip"
            disabled={
              bgBusy || (!hasCustomBg && backgroundMode === "default")
            }
            onClick={() => void onResetBackground()}
          >
            Reset
          </button>
          <input
            ref={bgInputRef}
            className="settings-inline-file"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            hidden
            onChange={(e) =>
              void onBackgroundFile(e.target.files?.[0] ?? null)
            }
          />
        </div>
        {backgroundSrc ? (
          <p
            className="muted"
            style={{ margin: "0.35rem 0 0", fontSize: "0.8rem" }}
          >
            Custom background active.
          </p>
        ) : null}
        {bgError ? <div className="error-banner">{bgError}</div> : null}
      </li>

      <li className="settings-row settings-row--stack settings-row--compact-controls">
        <div className="settings-row-copy">
          <div id={accentLabelId} className="settings-row-title">
            Accent
          </div>
          <p className="settings-row-desc muted">
            Decorative highlights only — status colors stay semantic. Applies
            to sidebar neon edge and card borders.
          </p>
        </div>
        <div
          className="settings-appearance-sub"
          role="group"
          aria-labelledby={accentLabelId}
        >
          <button
            type="button"
            className={`settings-chip${accentMode === "default" ? " is-active" : ""}`}
            aria-pressed={accentMode === "default"}
            onClick={() => setAccentMode("default")}
          >
            Default
          </button>
          <button
            type="button"
            className={`settings-chip${accentMode === "auto" ? " is-active" : ""}`}
            aria-pressed={accentMode === "auto"}
            onClick={() => setAccentMode("auto")}
          >
            Auto
          </button>
          <button
            type="button"
            className={`settings-chip${accentMode === "custom" ? " is-active" : ""}`}
            aria-pressed={accentMode === "custom"}
            onClick={() => setAccentMode("custom")}
          >
            Custom
          </button>
          <button
            type="button"
            className="settings-chip"
            onClick={() => resetAccent()}
          >
            Reset
          </button>
        </div>
        {accentMode === "custom" ? (
          <ColorSwatchGroup
            className="appearance-swatches"
            label="Accent color presets"
            options={accentOptions}
            selectedId={accentSelectedId}
            customHex={accentColor}
            customActive={accentCustomActive}
            onSelectPreset={(_id, hex) => setAccentColor(hex)}
            onSelectCustom={(hex) => setAccentColor(hex)}
          />
        ) : null}
      </li>

      <li className="settings-row">
        <div className="settings-row-copy">
          <div id={trailLabelId} className="settings-row-title">
            Mouse trail
          </div>
          <p id={trailDescId} className="settings-row-desc muted">
            Soft magnetic pointer follower while you move.
            {trailDisabled ? " Desktop only on this device." : null}
          </p>
        </div>
        <div className="settings-row-control">
          {trailDisabled ? (
            <span className="settings-desktop-only muted">Desktop only</span>
          ) : null}
          <PremiumSwitch
            variant="plain"
            checked={trailOn && !trailDisabled}
            disabled={trailDisabled}
            onChange={(next) => setTrailPref(next ? "on" : "off")}
            aria-labelledby={trailLabelId}
            aria-describedby={trailDescId}
            aria-label={
              trailDisabled
                ? "Mouse trail unavailable — desktop only"
                : trailOn
                  ? "Turn off mouse trail"
                  : "Turn on mouse trail"
            }
            title={
              trailDisabled
                ? "Desktop only"
                : trailOn
                  ? "Mouse trail on"
                  : "Mouse trail off"
            }
          />
        </div>
      </li>

      <li className="settings-row settings-row--stack settings-row--compact-controls">
        <div className="settings-row-copy">
          <div id={trailColorLabelId} className="settings-row-title">
            Trail color
          </div>
          <p className="settings-row-desc muted">
            Independent from accent. Default follows theme emerald / sage.
          </p>
        </div>
        <div
          className="settings-appearance-sub"
          role="group"
          aria-labelledby={trailColorLabelId}
        >
          <button
            type="button"
            className={`settings-chip${trailColorMode === "default" ? " is-active" : ""}`}
            aria-pressed={trailColorMode === "default"}
            onClick={() => setTrailColorMode("default")}
          >
            Default
          </button>
          <button
            type="button"
            className={`settings-chip${trailColorMode !== "default" ? " is-active" : ""}`}
            aria-pressed={trailColorMode !== "default"}
            onClick={() => {
              if (trailColorMode === "default") {
                setTrailPreset(trailPreset);
              }
            }}
          >
            Custom
          </button>
          <button
            type="button"
            className="settings-chip"
            onClick={() => resetTrailColor()}
          >
            Reset
          </button>
        </div>
        {trailColorMode !== "default" ? (
          <ColorSwatchGroup
            className="appearance-swatches"
            label="Trail color presets"
            options={trailOptions}
            selectedId={trailSelectedId}
            customHex={trailCustom}
            customActive={trailCustomActive}
            onSelectPreset={(id) => setTrailPreset(id as MouseTrailPreset)}
            onSelectCustom={(hex) => setTrailCustom(hex)}
          />
        ) : null}
      </li>
    </ul>
  );

  if (!showHeading) {
    return <div className={className || undefined}>{body}</div>;
  }

  return (
    <section
      className={`card settings-card glass-panel panel-card appearance-settings ${className}`.trim()}
    >
      <h2>Appearance</h2>
      {body}
    </section>
  );
}
