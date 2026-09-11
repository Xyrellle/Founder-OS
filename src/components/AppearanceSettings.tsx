import { useId, useMemo, useRef, useState } from "react";
import {
  deleteProfileBackground,
  updateBackgroundFocal,
  uploadProfileBackground,
} from "../lib/api";
import {
  ACCENT_PRESET_ORDER,
  ACCENT_PRESETS,
  normalizeHex,
} from "../lib/appearance";
import {
  DEFAULT_FOCAL,
  MAIN_BACKGROUND_ASPECT,
  SIDEBAR_BACKGROUND_ASPECT,
  type FocalPoint,
} from "../lib/imageCrop";
import { prepareBackgroundImageForUpload } from "../lib/mediaUpload";
import {
  MOUSE_TRAIL_EFFECT_ORDER,
  MOUSE_TRAIL_EFFECTS,
  MOUSE_TRAIL_PRESETS,
  type MouseTrailEffectStyle,
  type MouseTrailPreset,
} from "../lib/mouseTrail";
import {
  THEME_PRESET_ORDER,
  THEME_PRESETS,
  type ThemePreset,
} from "../lib/theme";
import ColorSwatchGroup from "./ColorSwatchGroup";
import MediaCropModal from "./MediaCropModal";
import PremiumSwitch from "./PremiumSwitch";
import { useAppearance } from "./AppearanceProvider";
import { useFounderProfile } from "./FounderProfileProvider";
import { useMouseTrail } from "./MouseTrailProvider";
import { useTheme } from "./ThemeProvider";

type AppearanceSettingsProps = {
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

type CropTarget = "upload" | "main" | "sidebar" | null;

/**
 * Shared Appearance panel hierarchy:
 * Theme Preset → Background → Accent → Mouse Trail
 */
export default function AppearanceSettings({
  showHeading = true,
  className = "",
}: AppearanceSettingsProps) {
  const [bgBusy, setBgBusy] = useState(false);
  const [bgError, setBgError] = useState<string | null>(null);
  const bgInputRef = useRef<HTMLInputElement | null>(null);
  const [cropTarget, setCropTarget] = useState<CropTarget>(null);
  const [cropUrl, setCropUrl] = useState<string | null>(null);
  const pendingUploadRef = useRef<string | null>(null);

  const { themePreset, setThemePreset } = useTheme();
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
    effectStyle,
    setEffectStyle,
  } = useMouseTrail();
  const {
    backgroundMode,
    setBackgroundMode,
    backgroundSrc,
    mainFocal,
    sidebarFocal,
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
  const trailEffectLabelId = useId();

  const trailOn = trailPref === "on";
  const trailDisabled = !trailEnvOk;
  const hasCustomBg = Boolean(profile?.background_object_key);
  const liquidOwnsMain = themePreset === "liquid-fluid";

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
  const accentSelectedId = accentMode === "custom" ? accentMatch : null;
  const accentCustomActive = accentMode === "custom" && !accentMatch;

  const trailMatch = matchingPresetId(trailCustom, MOUSE_TRAIL_PRESETS);
  const trailSelectedId =
    trailColorMode === "preset"
      ? trailPreset
      : trailColorMode === "custom"
        ? trailMatch
        : null;
  const trailCustomActive = trailColorMode === "custom" && !trailMatch;

  function revokePending() {
    if (pendingUploadRef.current) {
      URL.revokeObjectURL(pendingUploadRef.current);
      pendingUploadRef.current = null;
    }
  }

  async function onBackgroundFile(file: File | null) {
    if (!file) return;
    setBgError(null);
    try {
      const blob = await prepareBackgroundImageForUpload(file);
      revokePending();
      const url = URL.createObjectURL(blob);
      pendingUploadRef.current = url;
      setCropUrl(url);
      setCropTarget("upload");
    } catch (err: unknown) {
      setBgError(err instanceof Error ? err.message : "Upload failed");
    } finally {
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

  function openFocalEditor(which: "main" | "sidebar") {
    if (!backgroundSrc) return;
    setCropUrl(backgroundSrc);
    setCropTarget(which);
  }

  async function onCropConfirm(result: { focal: FocalPoint; blob?: Blob }) {
    setBgBusy(true);
    setBgError(null);
    try {
      if (cropTarget === "upload") {
        const src = pendingUploadRef.current;
        if (!src) throw new Error("Missing image");
        const blob = await (await fetch(src)).blob();
        const next = await uploadProfileBackground(blob);
        const withFocal = await updateBackgroundFocal({
          background_main_focal: result.focal,
          background_sidebar_focal: result.focal,
        });
        setProfile({ ...next, ...withFocal, updated_at: withFocal.updated_at });
        setBackgroundMode("custom");
      } else if (cropTarget === "main") {
        const next = await updateBackgroundFocal({
          background_main_focal: result.focal,
        });
        setProfile(next);
      } else if (cropTarget === "sidebar") {
        const next = await updateBackgroundFocal({
          background_sidebar_focal: result.focal,
        });
        setProfile(next);
      }
      setCropTarget(null);
      setCropUrl(null);
      revokePending();
    } catch (err: unknown) {
      setBgError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setBgBusy(false);
    }
  }

  function onCropCancel() {
    setCropTarget(null);
    setCropUrl(null);
    revokePending();
  }

  const cropInitial: FocalPoint =
    cropTarget === "sidebar"
      ? sidebarFocal
      : cropTarget === "main"
        ? mainFocal
        : DEFAULT_FOCAL;

  const body = (
    <ul className="settings-rows appearance-settings-rows">
      <li className="settings-row settings-row--stack settings-row--compact-controls">
        <div className="settings-row-copy">
          <div id={themeLabelId} className="settings-row-title">
            Theme Preset
          </div>
          <p id={themeDescId} className="settings-row-desc muted">
            {THEME_PRESETS[themePreset].description}. Saved on this device.
            {liquidOwnsMain
              ? " Liquid Fluid owns the main stage; custom background is kept and restores when you switch back."
              : null}
          </p>
        </div>
        <div
          className="settings-appearance-sub"
          role="group"
          aria-labelledby={themeLabelId}
          aria-describedby={themeDescId}
        >
          <label className="appearance-select-wrap">
            <span className="sr-only">Theme Preset</span>
            <select
              className="appearance-select"
              value={themePreset}
              onChange={(e) =>
                setThemePreset(e.target.value as ThemePreset)
              }
              aria-labelledby={themeLabelId}
            >
              {THEME_PRESET_ORDER.map((id) => (
                <option key={id} value={id}>
                  {THEME_PRESETS[id].label}
                </option>
              ))}
            </select>
          </label>
          {THEME_PRESET_ORDER.map((id) => (
            <button
              key={id}
              type="button"
              className={`settings-chip${themePreset === id ? " is-active" : ""}`}
              aria-pressed={themePreset === id}
              title={THEME_PRESETS[id].description}
              onClick={() => setThemePreset(id)}
            >
              {THEME_PRESETS[id].label}
            </button>
          ))}
        </div>
      </li>

      <li className="settings-row settings-row--stack settings-row--compact-controls">
        <div className="settings-row-copy">
          <div id={bgLabelId} className="settings-row-title">
            Background
          </div>
          <p className="settings-row-desc muted">
            One private original image. Main (landscape) and sidebar (portrait)
            framing use focal metadata. Default keeps official sidebar art.
            {liquidOwnsMain
              ? " Fluid currently owns main; sidebar framing still applies."
              : null}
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
            disabled={bgBusy || !hasCustomBg || backgroundMode !== "custom"}
            onClick={() => openFocalEditor("main")}
          >
            Frame main
          </button>
          <button
            type="button"
            className="settings-chip"
            disabled={bgBusy || !hasCustomBg || backgroundMode !== "custom"}
            onClick={() => openFocalEditor("sidebar")}
          >
            Frame sidebar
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
            Custom background saved
            {liquidOwnsMain ? " (muted under Liquid Fluid)." : "."}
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
            Pointer effects while you move.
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
          <div id={trailEffectLabelId} className="settings-row-title">
            Trail effect
          </div>
          <p className="settings-row-desc muted">
            Distinct engines (independent of accent). Reduced-motion disables
            the trail.
          </p>
        </div>
        <div
          className="settings-appearance-sub"
          role="group"
          aria-labelledby={trailEffectLabelId}
        >
          {MOUSE_TRAIL_EFFECT_ORDER.map((id) => (
            <button
              key={id}
              type="button"
              className={`settings-chip${effectStyle === id ? " is-active" : ""}`}
              aria-pressed={effectStyle === id}
              title={MOUSE_TRAIL_EFFECTS[id].description}
              onClick={() => setEffectStyle(id as MouseTrailEffectStyle)}
            >
              {MOUSE_TRAIL_EFFECTS[id].label}
            </button>
          ))}
        </div>
      </li>

      <li className="settings-row settings-row--stack settings-row--compact-controls">
        <div className="settings-row-copy">
          <div id={trailColorLabelId} className="settings-row-title">
            Trail color
          </div>
          <p className="settings-row-desc muted">
            Independent from accent. Default follows theme.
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

  return (
    <>
      {showHeading ? (
        <section
          className={`card settings-card glass-panel panel-card appearance-settings ${className}`.trim()}
        >
          <h2>Appearance</h2>
          {body}
        </section>
      ) : (
        <div className={className || undefined}>{body}</div>
      )}
      {cropUrl && cropTarget ? (
        <MediaCropModal
          open
          title={
            cropTarget === "sidebar"
              ? "Frame sidebar"
              : cropTarget === "main"
                ? "Frame main background"
                : "Upload background"
          }
          imageUrl={cropUrl}
          mode="focal"
          aspect={
            cropTarget === "sidebar"
              ? SIDEBAR_BACKGROUND_ASPECT
              : MAIN_BACKGROUND_ASPECT
          }
          initialFocal={cropInitial}
          confirmLabel="Save"
          onCancel={onCropCancel}
          onConfirm={onCropConfirm}
        />
      ) : null}
    </>
  );
}
