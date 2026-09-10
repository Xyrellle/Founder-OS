import {
  formatStatusLabel,
  statusSignalForProject,
  type StatusSignal,
} from "../lib/dashboard";
import type { LifecycleState } from "../lib/constants";

type StatusPillProps = {
  project?: {
    needs_attention: boolean;
    lifecycle_state: LifecycleState;
  };
  signal?: StatusSignal;
  className?: string;
  /** Hide emoji; color + text carry meaning (reference pills). */
  quiet?: boolean;
};

/** Capsule status: Active emerald, Paused amber, Planned cool blue, Blocked orange/red, Finished gray. */
export default function StatusPill({
  project,
  signal: signalProp,
  className = "",
  quiet = true,
}: StatusPillProps) {
  const signal =
    signalProp ??
    (project
      ? statusSignalForProject(project)
      : {
          key: "ACTIVE",
          emoji: "🟢",
          label: "Active",
          kind: "lifecycle" as const,
          lifecycle: "ACTIVE" as LifecycleState,
        });
  const title = formatStatusLabel(signal);

  return (
    <span
      className={`status-pill status-pill-${signal.key} ${className}`.trim()}
      title={title}
      aria-label={title}
    >
      <span className="status-pill-dot" aria-hidden="true" />
      {!quiet ? (
        <span className="status-pill-emoji" aria-hidden="true">
          {signal.emoji}
        </span>
      ) : null}
      <span className="status-pill-label">{signal.label}</span>
    </span>
  );
}
