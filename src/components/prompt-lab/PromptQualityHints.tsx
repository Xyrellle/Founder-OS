import type { PromptQualityWarning } from "../../lib/promptQuality";

export default function PromptQualityHints({
  warnings,
}: {
  warnings: PromptQualityWarning[];
}) {
  if (!warnings.length) return null;
  return (
    <ul className="prompt-lab-quality" aria-label="Quality hints">
      {warnings.map((w) => (
        <li key={w.id} className={`is-${w.level}`}>
          {w.message}
        </li>
      ))}
    </ul>
  );
}
