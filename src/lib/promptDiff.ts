/**
 * Lightweight line-based diff for Prompt Lab side-by-side compare.
 * Selective merge only for unchanged / wholly added / wholly removed lines
 * (low-risk). Mixed/changed hunks are not selectively mergeable.
 */

export type DiffOp = "equal" | "added" | "removed" | "changed";

export type DiffLine = {
  op: DiffOp;
  left?: string;
  right?: string;
  /** Index into original (left) lines; -1 if none */
  leftIndex: number;
  /** Index into enhanced (right) lines; -1 if none */
  rightIndex: number;
};

function splitLines(text: string): string[] {
  if (text === "") return [];
  return text.replace(/\r\n/g, "\n").split("\n");
}

/**
 * Myers-inspired simple LCS line diff (O(n*m) — fine for prompt sizes ≤20k).
 */
export function diffLines(original: string, modified: string): DiffLine[] {
  const a = splitLines(original);
  const b = splitLines(modified);
  const n = a.length;
  const m = b.length;
  const dp: number[][] = Array.from({ length: n + 1 }, () =>
    Array(m + 1).fill(0),
  );
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      if (a[i] === b[j]) dp[i]![j] = dp[i + 1]![j + 1]! + 1;
      else dp[i]![j] = Math.max(dp[i + 1]![j]!, dp[i]![j + 1]!);
    }
  }
  const out: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      out.push({
        op: "equal",
        left: a[i],
        right: b[j],
        leftIndex: i,
        rightIndex: j,
      });
      i++;
      j++;
    } else if (dp[i + 1]![j]! >= dp[i]![j + 1]!) {
      out.push({
        op: "removed",
        left: a[i],
        leftIndex: i,
        rightIndex: -1,
      });
      i++;
    } else {
      out.push({
        op: "added",
        right: b[j],
        leftIndex: -1,
        rightIndex: j,
      });
      j++;
    }
  }
  while (i < n) {
    out.push({
      op: "removed",
      left: a[i],
      leftIndex: i,
      rightIndex: -1,
    });
    i++;
  }
  while (j < m) {
    out.push({
      op: "added",
      right: b[j],
      leftIndex: -1,
      rightIndex: j,
    });
    j++;
  }

  // Collapse adjacent removed+added into changed for readability
  const collapsed: DiffLine[] = [];
  for (let k = 0; k < out.length; k++) {
    const cur = out[k]!;
    const next = out[k + 1];
    if (cur.op === "removed" && next?.op === "added") {
      collapsed.push({
        op: "changed",
        left: cur.left,
        right: next.right,
        leftIndex: cur.leftIndex,
        rightIndex: next.rightIndex,
      });
      k++;
    } else {
      collapsed.push(cur);
    }
  }
  return collapsed;
}

/**
 * Build merged text from selective picks.
 * Only equal / added / removed are safe; `changed` must pick left OR right wholly.
 * Returns null if selection is incomplete for a changed line.
 */
export function mergeDiffSelection(
  lines: DiffLine[],
  picks: Array<"left" | "right" | "skip">,
): string | null {
  if (picks.length !== lines.length) return null;
  const parts: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    const pick = picks[i]!;
    if (line.op === "equal") {
      parts.push(line.left ?? "");
      continue;
    }
    if (line.op === "added") {
      if (pick === "right") parts.push(line.right ?? "");
      // skip / left → omit
      continue;
    }
    if (line.op === "removed") {
      if (pick === "left") parts.push(line.left ?? "");
      continue;
    }
    // changed — must explicitly pick
    if (pick === "left") parts.push(line.left ?? "");
    else if (pick === "right") parts.push(line.right ?? "");
    else return null;
  }
  return parts.join("\n");
}

/** True when selective merge is low-risk (no changed hunks, or caller accepts full replace). */
export function isSelectiveMergeLowRisk(lines: DiffLine[]): boolean {
  return !lines.some((l) => l.op === "changed");
}
