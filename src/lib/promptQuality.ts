/**
 * Lightweight deterministic quality warnings for Prompt Lab.
 * No fake scores / ratings — only concrete, checkable signals.
 */

export type PromptQualityWarning = {
  id: string;
  level: "info" | "warn";
  message: string;
};

const SECRETISH =
  /\b(api[_-]?key|secret|password|passwd|token|bearer\s+[a-z0-9._-]{20,}|sk-[a-z0-9]{20,})\b/i;

export function analyzePromptQuality(input: {
  title?: string;
  body: string;
  tags?: string[];
  targetAi?: string;
  hasUnresolvedVars?: boolean;
  missingVarNames?: string[];
}): PromptQualityWarning[] {
  const warnings: PromptQualityWarning[] = [];
  const body = input.body ?? "";
  const trimmed = body.trim();

  if (!trimmed) {
    warnings.push({
      id: "empty-body",
      level: "warn",
      message: "Body is empty.",
    });
    return warnings;
  }

  if (trimmed.length < 24) {
    warnings.push({
      id: "very-short",
      level: "info",
      message: "Body is very short — consider adding role, goal, or constraints.",
    });
  }

  if (trimmed.length > 12000) {
    warnings.push({
      id: "very-long",
      level: "info",
      message: "Body is very long — some models truncate context; consider splitting.",
    });
  }

  if (!/[.?!]\s*$/m.test(trimmed) && trimmed.length > 80) {
    warnings.push({
      id: "no-clear-ask",
      level: "info",
      message: "No clear closing ask/instruction detected — add an explicit output request.",
    });
  }

  const lower = trimmed.toLowerCase();
  const hasRole =
    /\b(you are|act as|role:|as a )\b/i.test(trimmed) ||
    lower.includes("system:");
  const hasConstraint =
    /\b(must|do not|don't|never|only|constraint|rules?:)\b/i.test(trimmed);
  const hasFormat =
    /\b(json|markdown|bullet|format|output|respond with|return)\b/i.test(
      trimmed,
    );

  if (trimmed.length > 120 && !hasRole) {
    warnings.push({
      id: "no-role",
      level: "info",
      message: "No role/persona cue — optional but often helps consistency.",
    });
  }
  if (trimmed.length > 200 && !hasConstraint) {
    warnings.push({
      id: "no-constraints",
      level: "info",
      message: "No explicit constraints detected (must / do not / never).",
    });
  }
  if (trimmed.length > 200 && !hasFormat) {
    warnings.push({
      id: "no-output-format",
      level: "info",
      message: "No output-format cue (JSON / markdown / bullets / etc.).",
    });
  }

  if (SECRETISH.test(trimmed) || SECRETISH.test(input.title ?? "")) {
    warnings.push({
      id: "secretish",
      level: "warn",
      message:
        "Possible secret/credential pattern — remove keys/tokens before sharing or enhancing.",
    });
  }

  if (input.hasUnresolvedVars || (input.missingVarNames?.length ?? 0) > 0) {
    const names = input.missingVarNames?.join(", ");
    warnings.push({
      id: "unresolved-vars",
      level: "warn",
      message: names
        ? `Unresolved variables: ${names}`
        : "Template has unresolved {{variables}}.",
    });
  }

  const tags = input.tags ?? [];
  if (tags.length === 0 && trimmed.length > 40) {
    warnings.push({
      id: "no-tags",
      level: "info",
      message: "No tags — tags help filter and bulk actions.",
    });
  }

  if (input.targetAi === "Other") {
    warnings.push({
      id: "target-other",
      level: "info",
      message: 'Target AI is "Other" — pick a specific model family when possible.',
    });
  }

  return warnings;
}
