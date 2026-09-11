import AppearanceSettings from "../components/AppearanceSettings";

/** Dedicated Appearance studio — Theme / Background / Accent / Mouse Trail only. */
export default function AppearancePage() {
  return (
    <>
      <div className="page-header">
        <div>
          <h1>Appearance</h1>
          <p className="page-subtitle">
            Theme, background, accent, and mouse trail — full-width studio.
          </p>
        </div>
      </div>

      <div className="appearance-studio">
        <AppearanceSettings className="appearance-studio-panel" />
      </div>
    </>
  );
}
