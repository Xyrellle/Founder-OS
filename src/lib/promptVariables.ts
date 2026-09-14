/**
 * Deterministic {{variable}} detection + resolution for Prompt Lab.
 * Never mutates the saved template — resolve only for Use / Copy flows.
 */

/** Match {{name}} where name is letters, digits, underscore (no spaces/nested). */
const VAR_RE = /\{\{\s*([A-Za-z_][A-Za-z0-9_]*)\s*\}\}/g;

export type PromptVariableDetection = {
  names: string[];
  occurrences: Array<{ name: string; start: number; end: number }>;
};

export function detectPromptVariables(body: string): PromptVariableDetection {
  const occurrences: Array<{ name: string; start: number; end: number }> = [];
  const seen = new Set<string>();
  const names: string[] = [];
  const re = new RegExp(VAR_RE.source, "g");
  let m: RegExpExecArray | null;
  while ((m = re.exec(body)) !== null) {
    const name = m[1]!;
    occurrences.push({ name, start: m.index, end: m.index + m[0].length });
    if (!seen.has(name)) {
      seen.add(name);
      names.push(name);
    }
  }
  return { names, occurrences };
}

export type ResolveVariablesResult = {
  text: string;
  missing: string[];
  filled: string[];
};

/**
 * Resolve {{name}} with provided values. Unresolved placeholders stay in place
 * and are listed in `missing`. Does not mutate the input string reference.
 */
export function resolvePromptVariables(
  body: string,
  values: Record<string, string>,
): ResolveVariablesResult {
  const { names } = detectPromptVariables(body);
  const missing: string[] = [];
  const filled: string[] = [];
  const text = body.replace(VAR_RE, (_full, name: string) => {
    if (!Object.prototype.hasOwnProperty.call(values, name)) {
      if (!missing.includes(name)) missing.push(name);
      return `{{${name}}}`;
    }
    const v = values[name] ?? "";
    if (v.trim() === "") {
      if (!missing.includes(name)) missing.push(name);
      return `{{${name}}}`;
    }
    if (!filled.includes(name)) filled.push(name);
    return v;
  });
  // Also flag declared names that never appeared in replace (shouldn't happen)
  for (const n of names) {
    if (!filled.includes(n) && !missing.includes(n)) missing.push(n);
  }
  return { text, missing, filled };
}

export function hasPromptVariables(body: string): boolean {
  return detectPromptVariables(body).names.length > 0;
}
