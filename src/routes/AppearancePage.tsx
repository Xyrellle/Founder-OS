import AppearanceSettings from "../components/AppearanceSettings";

/** Dedicated Appearance experience — Theme / Background / Accent / Mouse Trail only. */
export default function AppearancePage() {
  return (
    <>
      <div className="page-header">
        <div>
          <h1>Appearance</h1>
          <p className="page-subtitle">
            Theme, background, accent, and mouse trail — cinematic and compact.
          </p>
        </div>
      </div>

      <div className="settings-grid appearance-page-grid">
        <AppearanceSettings />
      </div>
    </>
  );
}
