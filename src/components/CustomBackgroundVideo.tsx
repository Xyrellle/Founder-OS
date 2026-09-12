import { useEffect, useRef } from "react";
import { useAppearance } from "./AppearanceProvider";
import { useTheme } from "./ThemeProvider";

/**
 * One muted looping MP4/WebM custom background.
 * Matrix / Liquid mute visually (CSS) and pause playback; switching back restores.
 * reduced-motion → no autoplay (paused poster/static frame).
 */
export default function CustomBackgroundVideo() {
  const { backgroundVideoSrc, mainFocal, backgroundMode } = useAppearance();
  const { themePreset } = useTheme();
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const stageOwns =
    themePreset === "liquid-fluid" || themePreset === "matrix";
  const active =
    backgroundMode === "custom" && Boolean(backgroundVideoSrc);

  useEffect(() => {
    const root = document.documentElement;
    if (active) {
      root.setAttribute("data-bg-kind", "video");
    } else if (root.getAttribute("data-bg-kind") === "video") {
      root.removeAttribute("data-bg-kind");
      root.removeAttribute("data-bg-video-paused");
    }
  }, [active]);

  useEffect(() => {
    const el = videoRef.current;
    if (!el || !active) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const root = document.documentElement;

    function syncPlayback() {
      const video = videoRef.current;
      if (!video) return;
      const hidden = document.visibilityState === "hidden";
      const shouldPlay = !reduced.matches && !stageOwns && !hidden;
      root.setAttribute("data-bg-video-paused", shouldPlay ? "0" : "1");
      if (shouldPlay) {
        void video.play().catch(() => {
          /* autoplay policy — leave paused */
        });
      } else {
        video.pause();
      }
    }

    syncPlayback();
    reduced.addEventListener("change", syncPlayback);
    document.addEventListener("visibilitychange", syncPlayback);
    return () => {
      reduced.removeEventListener("change", syncPlayback);
      document.removeEventListener("visibilitychange", syncPlayback);
    };
  }, [active, stageOwns, backgroundVideoSrc]);

  if (!active || !backgroundVideoSrc) return null;

  return (
    <video
      ref={videoRef}
      className="custom-bg-video"
      src={backgroundVideoSrc}
      muted
      loop
      playsInline
      autoPlay
      preload="metadata"
      controls={false}
      disablePictureInPicture
      aria-hidden="true"
      style={{
        objectPosition: `${mainFocal.x}% ${mainFocal.y}%`,
      }}
    />
  );
}
