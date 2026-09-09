import { z } from "zod";
import { LIFECYCLE_STATES, PRIORITIES } from "./constants";

export const lifecycleStateSchema = z.enum(LIFECYCLE_STATES);
export const prioritySchema = z.enum(PRIORITIES);

const requiredName = z.string().trim().min(1, "Name is required").max(200);

const categoryInput = z
  .union([z.string().trim().min(1).max(100), z.literal(""), z.null()])
  .optional();

function normalizeCategory(
  v: string | null | undefined,
): string | null | undefined {
  if (v === undefined) return undefined;
  if (v === "" || v === null) return null;
  return v;
}

export const createProjectSchema = z.object({
  name: requiredName,
  objective: z.string().max(4000).optional().default(""),
  short_description: z.string().max(500).optional().default(""),
  lifecycle_state: lifecycleStateSchema.optional().default("WAITING"),
  priority: prioritySchema.optional().default("NORMAL"),
  current_state: z.string().max(2000).optional().default(""),
  blocker: z.string().max(2000).optional().default(""),
  needs_attention: z.boolean().optional().default(false),
  next_action: z.string().max(2000).optional().default(""),
  category: categoryInput.transform((v) => normalizeCategory(v) ?? null),
});

export const updateProjectSchema = z
  .object({
    name: requiredName.optional(),
    objective: z.string().max(4000).optional(),
    short_description: z.string().max(500).optional(),
    lifecycle_state: lifecycleStateSchema.optional(),
    priority: prioritySchema.optional(),
    current_state: z.string().max(2000).optional(),
    blocker: z.string().max(2000).optional(),
    needs_attention: z.boolean().optional(),
    next_action: z.string().max(2000).optional(),
    category: categoryInput.transform((v) => normalizeCategory(v)),
  })
  .strict();

export type CreateProjectInput = z.infer<typeof createProjectSchema>;
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;

export type ProjectDTO = {
  id: string;
  name: string;
  objective: string;
  short_description: string;
  lifecycle_state: z.infer<typeof lifecycleStateSchema>;
  priority: z.infer<typeof prioritySchema>;
  current_state: string;
  blocker: string;
  needs_attention: boolean;
  next_action: string;
  category: string | null;
  created_at: string;
  updated_at: string;
  paused_at: string | null;
  closed_at: string | null;
};
