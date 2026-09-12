/** Distinct JARVIS glyph — Accent-glow orb for sidebar entry. */
export function JarvisOrb({ className = "" }: { className?: string }) {
  return (
    <span
      className={`jarvis-orb${className ? ` ${className}` : ""}`}
      aria-hidden="true"
    />
  );
}

export default JarvisOrb;
