import { Palette } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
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
import {
  prepareBackgroundImageForUpload,
  prepareBackgroundVideoForUpload,
} from "../lib/mediaUpload";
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
  presetOwnsMainStage,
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

const TRAIL_COLOR_UI_ORDER: Array<"default" | MouseTrailPreset | "custom"> = [
  "default",
  "cyan",
  "blue",
  "purple",
  "pink",
  "red",
  "orange",
  "white",
  "custom",
];

/**
 * Shared Appearance panel — one outer surface, four sections:
 * THEME · BACKGROUND · ACCENT · MOUSE TRAIL
 */
export default function AppearanceSettings({
  showHeading = true,
  className = "",
}: AppearanceSettingsProps) {
  const [bgBusy, setBgBusy] = useState(false);
  const [bgError, setBgError] = useState<string | null>(null);
  const bgInputRef = useRef<HTMLInputElement | null>(null);
  const bgVideoInputRef = useRef<HTMLInputElement | null>(null);
  const [bgMediaKind, setBgMediaKind] = useState<"image" | "video">("image");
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
    backgroundVideoSrc,
    backgroundIsVideo,
    mainFocal,
    sidebarFocal,
    accentMode,
    accentColor,
    setAccentMode,
    setAccentColor,
    resetAccent,
    neonEdge,
    setNeonEdge,
  } = useAppearance();
  useEffect(() => {
    if (backgroundIsVideo) setBgMediaKind("video");
  }, [backgroundIsVideo]);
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
  const neonLabelId = useId();
  const neonDescId = useId();

  const trailOn = trailPref === "on";
  const trailDisabled = !trailEnvOk;
  const hasCustomBg = Boolean(profile?.background_object_key);
  const stageOwnsMain = presetOwnsMainStage(themePreset);
  const liquidOwnsMain = themePreset === "liquid-fluid";
  const matrixOwnsMain = themePreset === "matrix";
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

  /** UI: Default / named presets / Custom — localStorage keeps default|preset|custom. */
  const trailColorUiValue =
    trailColorMode === "default"
      ? "default"
      : trailColorMode === "custom"
        ? "custom"
        : trailPreset;

  const trailColorOptions = useMemo(
    () =>
      TRAIL_COLOR_UI_ORDER.map((id) => {
        if (id === "default") {
          return {
            value: "default",
            label: "Default",
            subtitle: "Official emerald-mint",
            swatchColor: "#34d399",
          };
        }
        if (id === "custom") {
          return {
            value: "custom",
            label: "Custom",
            subtitle: "Picker or hex",
            swatchColor: trailCustom,
          };
        }
        return {
          value: id,
          label: MOUSE_TRAIL_PRESETS[id].label,
          subtitle: MOUSE_TRAIL_PRESETS[id].hex,
          swatchColor: MOUSE_TRAIL_PRESETS[id].hex,
        };
      }),
    [trailCustom],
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

  const accentMatch = matchingPresetId(accentColor, ACCENT_PRESETS);
  const accentSelectedId = accentMode === "custom" ? accentMatch : null;
  const accentCustomActive = accentMode === "custom" && !accentMatch;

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

  async function onBackgroundVideoFile(file: File | null) {
    if (!file) return;
    setBgError(null);
    setBgBusy(true);
    try {
      const blob = await prepareBackgroundVideoForUpload(file);
      const next = await uploadProfileBackground(blob);
      const withFocal = await updateBackgroundFocal({
        background_main_focal: DEFAULT_FOCAL,
        background_sidebar_focal: DEFAULT_FOCAL,
      });
      setProfile({ ...next, ...withFocal, updated_at: withFocal.updated_at });
      setBackgroundMode("custom");
    } catch (err: unknown) {
      setBgError(err instanceof Error ? err.message : "Video upload failed");
    } finally {
      setBgBusy(false);
      if (bgVideoInputRef.current) bgVideoInputRef.current.value = "";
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
    if (backgroundIsVideo || !backgroundSrc) return;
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

  function onTrailColorUiChange(v: string) {
    if (v === "default") {
      setTrailColorMode("default");
      return;
    }
    if (v === "custom") {
      setTrailColorMode("custom");
      return;
    }
    if (v in MOUSE_TRAIL_PRESETS) {
      setTrailPreset(v as MouseTrailPreset);
    }
  }

  const cropInitial: FocalPoint =
    cropTarget === "sidebar"
      ? sidebarFocal
      : cropTarget === "main"
        ? mainFocal
        : DEFAULT_FOCAL;

  const body = (
    <div className="appearance-sections" role="group" aria-label="Appearance">
      <section className="appearance-section" aria-labelledby={themeLabelId}>
        <header className="appearance-section-head">
          <h3 id={themeLabelId} className="appearance-section-title">
            Theme
          </h3>
          <p id={themeDescId} className="appearance-section-desc muted">
            Visual preset for the whole OS. Independent of background crop.
            {liquidOwnsMain
              ? " Liquid Fluid owns the main stage; custom key and focals stay intact."
              : matrixOwnsMain
                ? " Matrix owns the main stage; custom key and focals stay intact."
                : null}
          </p>
        </header>
        <div className="appearance-section-controls">
          <FounderSelect
            aria-labelledby={themeLabelId}
            aria-describedby={themeDescId}
            value={themePreset}
            options={themeOptions}
            onChange={(v) => setThemePreset(v as ThemePreset)}
          />
        </div>
      </section>

      <section className="appearance-section" aria-labelledby={bgLabelId}>
        <header className="appearance-section-head">
          <h3 id={bgLabelId} className="appearance-section-title">
            Background
          </h3>
          <p id={bgDescId} className="appearance-section-desc muted">
            One private original. Main (landscape) and sidebar (portrait)
            framing use focal metadata — Theme never rewrites crop.
            {stageOwnsMain
              ? " Stage effect currently owns main; sidebar framing still applies."
              : null}
          </p>
        </header>
        <div className="appearance-section-controls">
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
          <input
            ref={bgVideoInputRef}
            className="settings-inline-file"
            type="file"
            accept="video/mp4,video/webm,.mp4,.webm"
            hidden
            onChange={(e) =>
              void onBackgroundVideoFile(e.target.files?.[0] ?? null)
            }
          />
          <div
            className={`appearance-disclose${showBgCustom || !hasCustomBg ? " is-open" : ""}`}
            hidden={!(showBgCustom || !hasCustomBg)}
          >
            <div
              className="settings-appearance-sub"
              role="group"
              aria-label="Background media type"
            >
              <button
                type="button"
                className={`settings-chip${bgMediaKind === "image" ? " is-active" : ""}`}
                aria-pressed={bgMediaKind === "image"}
                disabled={bgBusy}
                onClick={() => setBgMediaKind("image")}
              >
                Image
              </button>
              <button
                type="button"
                className={`settings-chip${bgMediaKind === "video" ? " is-active" : ""}`}
                aria-pressed={bgMediaKind === "video"}
                disabled={bgBusy}
                onClick={() => setBgMediaKind("video")}
              >
                Video (MP4)
              </button>
            </div>
            <div
              className="settings-appearance-sub"
              role="group"
              aria-label="Background actions"
            >
              <button
                type="button"
                className="settings-chip"
                disabled={bgBusy}
                onClick={() =>
                  bgMediaKind === "video"
                    ? bgVideoInputRef.current?.click()
                    : bgInputRef.current?.click()
                }
              >
                {hasCustomBg ? "Replace" : "Upload"}
              </button>
              {showBgCustom ? (
                <>
                  <button
                    type="button"
                    className="settings-chip"
                    disabled={bgBusy || !hasCustomBg || backgroundIsVideo}
                    onClick={() => openFocalEditor("main")}
                  >
                    Frame main
                  </button>
                  <button
                    type="button"
                    className="settings-chip"
                    disabled={bgBusy || !hasCustomBg || backgroundIsVideo}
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
            {showBgCustom && (backgroundSrc || backgroundVideoSrc) ? (
              <p className="appearance-status muted">
                Custom {backgroundIsVideo ? "video" : "image"} background saved
                {liquidOwnsMain
                  ? " (muted under Liquid Fluid)."
                  : matrixOwnsMain
                    ? " (muted under Matrix)."
                    : "."}
                {backgroundIsVideo
                  ? " Autoplay muted loop; pauses when hidden or reduced-motion."
                  : ""}
              </p>
            ) : null}
          </div>
          {bgError ? <div className="error-banner">{bgError}</div> : null}
        </div>
      </section>

      <section className="appearance-section" aria-labelledby={accentLabelId}>
        <header className="appearance-section-head">
          <h3 id={accentLabelId} className="appearance-section-title">
            Accent
          </h3>
          <p id={accentDescId} className="appearance-section-desc muted">
            Decorative highlights only — Active stays green, Paused amber,
            Error red. Feeds sidebar neon, borders, focus rings, and search.
          </p>
        </header>
        <div className="appearance-section-controls">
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
          <div className="appearance-subcontrol appearance-neon-edge">
            <div className="appearance-section-title-row">
              <div id={neonLabelId} className="appearance-sublabel">
                Neon Edge Animation
              </div>
              <div className="appearance-section-switch">
                <PremiumSwitch
                  variant="plain"
                  checked={neonEdge === "on"}
                  onChange={(next) => setNeonEdge(next ? "on" : "off")}
                  aria-labelledby={neonLabelId}
                  aria-describedby={neonDescId}
                  aria-label={
                    neonEdge === "on"
                      ? "Turn off neon edge animation"
                      : "Turn on neon edge animation"
                  }
                  title={
                    neonEdge === "on"
                      ? "Neon edge animation on"
                      : "Neon edge animation off"
                  }
                />
              </div>
            </div>
            <p id={neonDescId} className="appearance-section-desc muted">
              Animated accent border on major surfaces. Off keeps a static
              accent edge. Reduced motion always uses static.
            </p>
          </div>
        </div>
      </section>

      <section className="appearance-section" aria-labelledby={trailLabelId}>
        <header className="appearance-section-head">
          <div className="appearance-section-title-row">
            <h3 id={trailLabelId} className="appearance-section-title">
              Mouse Trail
            </h3>
            <div className="appearance-section-switch">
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
          </div>
          <p id={trailDescId} className="appearance-section-desc muted">
            Pointer effects while you move
            {trailDisabled ? " — desktop only on this device." : "."}
          </p>
        </header>
        <div
          className={`appearance-section-controls appearance-disclose${
            showTrailDetails ? " is-open" : ""
          }`}
          hidden={!showTrailDetails}
        >
          <div className="appearance-subcontrol">
            <div id={trailEffectLabelId} className="appearance-sublabel">
              Effect
            </div>
            <FounderSelect
              aria-labelledby={trailEffectLabelId}
              value={effectStyle}
              options={trailEffectOptions}
              onChange={(v) => setEffectStyle(v as MouseTrailEffectStyle)}
            />
          </div>
          <div className="appearance-subcontrol">
            <div id={trailColorLabelId} className="appearance-sublabel">
              Color
            </div>
            <FounderSelect
              aria-labelledby={trailColorLabelId}
              value={trailColorUiValue}
              options={trailColorOptions}
              onChange={onTrailColorUiChange}
            />
            <div
              className={`appearance-disclose${showTrailCustomColor ? " is-open" : ""}`}
              hidden={!showTrailCustomColor}
            >
              <ColorSwatchGroup
                className="appearance-swatches"
                label="Custom trail color"
                options={[]}
                selectedId={null}
                customHex={trailCustom}
                customActive
                onSelectPreset={() => undefined}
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
          </div>
        </div>
      </section>
    </div>
  );

  return (
    <>
      {showHeading ? (
        <section
          className={`card settings-card glass-panel panel-card appearance-settings appearance-settings--surface accent-neon-surface ${className}`.trim()}
        >
          <h2 className="settings-heading">
            <span className="settings-heading-icon" aria-hidden="true">
              <Palette size={18} strokeWidth={2} />
            </span>
            <span>Appearance</span>
          </h2>
          {body}
        </section>
      ) : (
        <div
          className={`appearance-settings appearance-settings--surface accent-neon-surface ${className}`.trim()}
        >
          {body}
        </div>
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
