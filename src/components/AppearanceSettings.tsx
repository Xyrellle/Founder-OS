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
import FounderSelect from "./FounderSelect";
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
  const bgDescId = useId();
  const accentLabelId = useId();
  const accentDescId = useId();
  const trailLabelId = useId();
  const trailDescId = useId();
  const trailColorLabelId = useId();
  const trailEffectLabelId = useId();

  const trailOn = trailPref === "on";
  const trailDisabled = !trailEnvOk;
  const hasCustomBg = Boolean(profile?.background_object_key);
  const liquidOwnsMain = themePreset === "liquid-fluid";
  const showBgCustom = backgroundMode === "custom";
  const showAccentCustom = accentMode === "custom";
  const showAccentAuto = accentMode === "auto";
  const showTrailDetails = trailOn && !trailDisabled;
  const showTrailCustomColor = showTrailDetails && trailColorMode === "custom";

  const themeOptions = useMemo(
    () =>
      THEME_PRESET_ORDER.map((id) => ({
        value: id,
        label: THEME_PRESETS[id].label,
        subtitle: THEME_PRESETS[id].description,
      })),
    [],
  );

  const bgOptions = useMemo(
    () => [
      {
        value: "default",
        label: "Default",
        subtitle: "Official cinematic art",
      },
      {
        value: "custom",
        label: "Custom",
        subtitle: hasCustomBg
          ? "Your private R2 background"
          : "Upload an image to enable",
        disabled: !hasCustomBg && backgroundMode !== "custom",
      },
    ],
    [hasCustomBg, backgroundMode],
  );

  const accentModeOptions = useMemo(
    () => [
      {
        value: "default",
        label: "Default",
        subtitle: "Official emerald tokens",
      },
      {
        value: "auto",
        label: "Auto",
        subtitle: "Sampled from background",
      },
      {
        value: "custom",
        label: "Custom",
        subtitle: "Presets, picker, or hex",
      },
    ],
    [],
  );

  const trailEffectOptions = useMemo(
    () =>
      MOUSE_TRAIL_EFFECT_ORDER.map((id) => ({
        value: id,
        label: MOUSE_TRAIL_EFFECTS[id].label,
        subtitle: MOUSE_TRAIL_EFFECTS[id].description,
      })),
    [],
  );

  const trailColorModeOptions = useMemo(
    () => [
      {
        value: "default",
        label: "Default",
        subtitle: "Follows theme trail tokens",
      },
      {
        value: "custom",
        label: "Custom",
        subtitle: "Presets, picker, or hex",
      },
    ],
    [],
  );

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
            Independent of Background Composition. Saved on this device.
            {liquidOwnsMain
              ? " Liquid Fluid owns the main stage; custom background key and focals stay intact and restore when you switch back."
              : null}
          </p>
        </div>
        <div className="settings-appearance-control">
          <FounderSelect
            aria-labelledby={themeLabelId}
            aria-describedby={themeDescId}
            value={themePreset}
            options={themeOptions}
            onChange={(v) => setThemePreset(v as ThemePreset)}
          />
        </div>
      </li>

      <li className="settings-row settings-row--stack settings-row--compact-controls">
        <div className="settings-row-copy">
          <div id={bgLabelId} className="settings-row-title">
            Background
          </div>
          <p id={bgDescId} className="settings-row-desc muted">
            One private original image. Main (landscape) and sidebar (portrait)
            framing use focal metadata. Theme Preset never rewrites crop.
            {liquidOwnsMain
              ? " Fluid currently owns main; sidebar framing still applies."
              : null}
          </p>
        </div>
        <div className="settings-appearance-control">
          <FounderSelect
            aria-labelledby={bgLabelId}
            aria-describedby={bgDescId}
            value={backgroundMode}
            options={bgOptions}
            onChange={(v) => {
              if (v === "custom" && !hasCustomBg) return;
              setBackgroundMode(v === "custom" ? "custom" : "default");
            }}
          />
        </div>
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
        <div
          className={`appearance-disclose${showBgCustom || !hasCustomBg ? " is-open" : ""}`}
          hidden={!(showBgCustom || !hasCustomBg)}
        >
          <div
            className="settings-appearance-sub"
            role="group"
            aria-label="Background actions"
          >
            <button
              type="button"
              className="settings-chip"
              disabled={bgBusy}
              onClick={() => bgInputRef.current?.click()}
            >
              {hasCustomBg ? "Replace" : "Upload"}
            </button>
            {showBgCustom ? (
              <>
                <button
                  type="button"
                  className="settings-chip"
                  disabled={bgBusy || !hasCustomBg}
                  onClick={() => openFocalEditor("main")}
                >
                  Frame main
                </button>
                <button
                  type="button"
                  className="settings-chip"
                  disabled={bgBusy || !hasCustomBg}
                  onClick={() => openFocalEditor("sidebar")}
                >
                  Frame sidebar
                </button>
                <button
                  type="button"
                  className="settings-chip"
                  disabled={bgBusy || !hasCustomBg}
                  onClick={() => void onResetBackground()}
                >
                  Reset
                </button>
              </>
            ) : null}
          </div>
          {showBgCustom && backgroundSrc ? (
            <p className="appearance-status muted">
              Custom background saved
              {liquidOwnsMain ? " (muted under Liquid Fluid)." : "."}
            </p>
          ) : null}
        </div>
        {bgError ? <div className="error-banner">{bgError}</div> : null}
      </li>

      <li className="settings-row settings-row--stack settings-row--compact-controls">
        <div className="settings-row-copy">
          <div id={accentLabelId} className="settings-row-title">
            Accent
          </div>
          <p id={accentDescId} className="settings-row-desc muted">
            Decorative highlights only — status colors stay semantic. Feeds the
            same CSS tokens for sidebar neon, borders, focus rings, and search.
          </p>
        </div>
        <div className="settings-appearance-control">
          <FounderSelect
            aria-labelledby={accentLabelId}
            aria-describedby={accentDescId}
            value={accentMode}
            options={accentModeOptions}
            onChange={(v) =>
              setAccentMode(
                v === "auto" || v === "custom" ? v : "default",
              )
            }
          />
        </div>
        <div
          className={`appearance-disclose${showAccentAuto ? " is-open" : ""}`}
          hidden={!showAccentAuto}
        >
          <p className="appearance-status muted">
            Auto samples the current background and writes the shared accent
            token set. Status greens / amber / red stay semantic.
          </p>
        </div>
        <div
          className={`appearance-disclose${showAccentCustom ? " is-open" : ""}`}
          hidden={!showAccentCustom}
        >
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
          <div className="settings-appearance-sub">
            <button
              type="button"
              className="settings-chip"
              onClick={() => resetAccent()}
            >
              Reset
            </button>
          </div>
        </div>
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

      <li
        className={`settings-row settings-row--stack settings-row--compact-controls appearance-disclose${
          showTrailDetails ? " is-open" : ""
        }`}
        hidden={!showTrailDetails}
      >
        <div className="settings-row-copy">
          <div id={trailEffectLabelId} className="settings-row-title">
            Trail effect
          </div>
          <p className="settings-row-desc muted">
            Eight distinct engines (independent of accent). Reduced-motion
            disables the trail.
          </p>
        </div>
        <div className="settings-appearance-control">
          <FounderSelect
            aria-labelledby={trailEffectLabelId}
            value={effectStyle}
            options={trailEffectOptions}
            onChange={(v) => setEffectStyle(v as MouseTrailEffectStyle)}
          />
        </div>
      </li>

      <li
        className={`settings-row settings-row--stack settings-row--compact-controls appearance-disclose${
          showTrailDetails ? " is-open" : ""
        }`}
        hidden={!showTrailDetails}
      >
        <div className="settings-row-copy">
          <div id={trailColorLabelId} className="settings-row-title">
            Trail color
          </div>
          <p className="settings-row-desc muted">
            Independent from accent. Default follows theme.
          </p>
        </div>
        <div className="settings-appearance-control">
          <FounderSelect
            aria-labelledby={trailColorLabelId}
            value={trailColorMode === "default" ? "default" : "custom"}
            options={trailColorModeOptions}
            onChange={(v) => {
              if (v === "default") {
                setTrailColorMode("default");
              } else if (trailColorMode === "default") {
                setTrailPreset(trailPreset);
              }
            }}
          />
        </div>
        <div
          className={`appearance-disclose${showTrailCustomColor ? " is-open" : ""}`}
          hidden={!showTrailCustomColor}
        >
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
          <div className="settings-appearance-sub">
            <button
              type="button"
              className="settings-chip"
              onClick={() => resetTrailColor()}
            >
              Reset
            </button>
          </div>
        </div>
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
