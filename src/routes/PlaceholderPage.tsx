type PlaceholderPageProps = {
  title: string;
  phase: string;
};

export default function PlaceholderPage({ title, phase }: PlaceholderPageProps) {
  return (
    <>
      <div className="page-header">
        <div>
          <h1>{title}</h1>
          <p className="muted">Placeholder — {phase}</p>
        </div>
      </div>
      <div className="placeholder-page">
        This nav target is stubbed for Phase 0/1. No behavior yet.
      </div>
    </>
  );
}
