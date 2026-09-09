import { planDecisionSupersession } from "../../src/lib/domain";
import type {
  CreateDecisionParsed,
  DecisionDTO,
} from "../../src/lib/validation";
import type { DecisionStatus } from "../../src/lib/constants";
import { generateId, nowIso } from "./ids";

export type DecisionRow = {
  id: string;
  project_id: string;
  title: string;
  decision: string;
  rationale: string;
  status: DecisionStatus;
  decided_at: string;
  supersedes_decision_id: string | null;
  created_at: string;
};

export function rowToDecision(row: DecisionRow): DecisionDTO {
  return {
    id: row.id,
    project_id: row.project_id,
    title: row.title,
    decision: row.decision,
    rationale: row.rationale,
    status: row.status,
    decided_at: row.decided_at,
    supersedes_decision_id: row.supersedes_decision_id,
    created_at: row.created_at,
  };
}

export async function listDecisions(
  db: D1Database,
  projectId: string,
): Promise<DecisionDTO[]> {
  const { results } = await db
    .prepare(
      `SELECT * FROM decisions
       WHERE project_id = ?
       ORDER BY
         CASE status WHEN 'CURRENT' THEN 0 ELSE 1 END,
         decided_at DESC,
         created_at DESC`,
    )
    .bind(projectId)
    .all<DecisionRow>();
  return (results ?? []).map(rowToDecision);
}

export async function getDecision(
  db: D1Database,
  projectId: string,
  id: string,
): Promise<DecisionDTO | null> {
  const row = await db
    .prepare(`SELECT * FROM decisions WHERE id = ? AND project_id = ?`)
    .bind(id, projectId)
    .first<DecisionRow>();
  return row ? rowToDecision(row) : null;
}

export async function createDecision(
  db: D1Database,
  projectId: string,
  input: CreateDecisionParsed,
): Promise<{ decision: DecisionDTO } | { error: string; status: number }> {
  let target: DecisionRow | null = null;
  if (input.supersedes_decision_id) {
    target = await db
      .prepare(`SELECT * FROM decisions WHERE id = ?`)
      .bind(input.supersedes_decision_id)
      .first<DecisionRow>();
  }

  const plan = planDecisionSupersession({
    projectId,
    supersedesDecisionId: input.supersedes_decision_id,
    target,
  });
  if (!plan.ok) {
    return { error: plan.error, status: 400 };
  }

  const id = generateId();
  const now = nowIso();
  const decidedAt = input.decided_at ?? now;

  if (plan.supersedesId) {
    // Flip old to SUPERSEDED; never rewrite old decision text.
    await db
      .prepare(
        `UPDATE decisions SET status = 'SUPERSEDED' WHERE id = ? AND project_id = ?`,
      )
      .bind(plan.supersedesId, projectId)
      .run();
  }

  await db
    .prepare(
      `INSERT INTO decisions (
        id, project_id, title, decision, rationale, status,
        decided_at, supersedes_decision_id, created_at
      ) VALUES (?, ?, ?, ?, ?, 'CURRENT', ?, ?, ?)`,
    )
    .bind(
      id,
      projectId,
      input.title,
      input.decision,
      input.rationale,
      decidedAt,
      plan.supersedesId,
      now,
    )
    .run();

  const created = await getDecision(db, projectId, id);
  if (!created) throw new Error("Failed to read created decision");
  return { decision: created };
}
