import type { DiffLine } from "../../lib/promptDiff";

type Props = {
  lines: DiffLine[];
  className?: string;
};

export default function PromptDiffView({ lines, className }: Props) {
  return (
    <div className={`prompt-lab-diff ${className ?? ""}`} aria-label="Diff">
      {lines.length === 0 ? (
        <p className="muted">No differences.</p>
      ) : (
        lines.map((line, i) => (
          <div
            key={i}
            className={`prompt-lab-diff-line is-${line.op}`}
          >
            {line.op === "equal" ? (
              <span className="prompt-lab-diff-text">{line.left}</span>
            ) : null}
            {line.op === "removed" || line.op === "changed" ? (
              <span className="prompt-lab-diff-text is-removed">
                − {line.left}
              </span>
            ) : null}
            {line.op === "added" || line.op === "changed" ? (
              <span className="prompt-lab-diff-text is-added">
                + {line.right}
              </span>
            ) : null}
          </div>
        ))
      )}
    </div>
  );
}
