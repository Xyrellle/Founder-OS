import { z } from "zod";
import {
  DECISION_STATUSES,
  LIFECYCLE_STATES,
  LINK_KINDS,
  NOTE_KINDS,
  PRIORITIES,
  RESUME_LIFECYCLE_STATES,
  TASK_STATUSES,
} from "./constants";
import { isHttpUrl } from "./domain";

/** Canonical string length limits — keep schemas + import template in sync. */
export const FIELD_LIMITS = {
  projectName: 200,
  shortDescription: 500,
  objective: 4000,
  currentState: 5000,
  blocker: 2000,
  nextAction: 2000,
  category: 100,
  taskTitle: 500,
  noteTitle: 300,
  noteBody: 20000,
  linkLabel: 200,
  linkUrl: 2000,
  promptTitle: 200,
  promptBody: 20000,
  promptNotes: 2000,
  promptTag: 40,
  promptTagsMax: 20,
  promptCollectionName: 120,
} as const;


export const lifecycleStateSchema = z.enum(LIFECYCLE_STATES);
export const prioritySchema = z.enum(PRIORITIES);
export const decisionStatusSchema = z.enum(DECISION_STATUSES);
export const noteKindSchema = z.enum(NOTE_KINDS);
export const linkKindSchema = z.enum(LINK_KINDS);
export const taskStatusSchema = z.enum(TASK_STATUSES);
export const resumeLifecycleSchema = z.enum(RESUME_LIFECYCLE_STATES);

const requiredName = z.string().trim().min(1, "Name is required").max(FIELD_LIMITS.projectName);

const categoryInput = z
  .union([z.string().trim().min(1).max(FIELD_LIMITS.category), z.literal(""), z.null()])
  .optional();

function normalizeCategory(
  v: string | null | undefined,
): string | null | undefined {
  if (v === undefined) return undefined;
  if (v === "" || v === null) return null;
  return v;
}

export const httpUrlSchema = z
  .string()
  .trim()
  .min(1, "URL is required")
  .max(FIELD_LIMITS.linkUrl)
  .refine(isHttpUrl, { message: "URL must be http or https" });

export const createProjectSchema = z.object({
  name: requiredName,
  objective: z.string().max(FIELD_LIMITS.objective).optional().default(""),
  short_description: z.string().max(FIELD_LIMITS.shortDescription).optional().default(""),
  lifecycle_state: lifecycleStateSchema.optional().default("PLANNING"),
  priority: prioritySchema.optional().default("NORMAL"),
  current_state: z.string().max(FIELD_LIMITS.currentState).optional().default(""),
  blocker: z.string().max(FIELD_LIMITS.blocker).optional().default(""),
  needs_attention: z.boolean().optional().default(false),
  next_action: z.string().max(FIELD_LIMITS.nextAction).optional().default(""),
  category: categoryInput.transform((v) => normalizeCategory(v) ?? null),
});

export const updateProjectSchema = z
  .object({
    name: requiredName.optional(),
    objective: z.string().max(FIELD_LIMITS.objective).optional(),
    short_description: z.string().max(FIELD_LIMITS.shortDescription).optional(),
    lifecycle_state: lifecycleStateSchema.optional(),
    priority: prioritySchema.optional(),
    current_state: z.string().max(FIELD_LIMITS.currentState).optional(),
    blocker: z.string().max(FIELD_LIMITS.blocker).optional(),
    needs_attention: z.boolean().optional(),
    next_action: z.string().max(FIELD_LIMITS.nextAction).optional(),
    category: categoryInput.transform((v) => normalizeCategory(v)),
    pinned: z.boolean().optional(),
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
  icon_object_key: string | null;
  pinned: boolean;
  cover_object_key: string | null;
  deleted_at: string | null;
  trash_expires_at: string | null;
};

export const createDecisionSchema = z.object({
  title: z.string().trim().min(1).max(300),
  decision: z.string().trim().min(1).max(8000),
  rationale: z.string().max(8000).optional().default(""),
  decided_at: z.string().datetime({ offset: true }).optional(),
  supersedes_decision_id: z
    .union([z.string().uuid(), z.literal(""), z.null()])
    .optional()
    .transform((v) => (v === "" || v == null ? null : v)),
});

export type CreateDecisionInput = z.input<typeof createDecisionSchema>;
export type CreateDecisionParsed = z.infer<typeof createDecisionSchema>;

export type DecisionDTO = {
  id: string;
  project_id: string;
  title: string;
  decision: string;
  rationale: string;
  status: z.infer<typeof decisionStatusSchema>;
  decided_at: string;
  supersedes_decision_id: string | null;
  created_at: string;
};

export const createNoteSchema = z.object({
  title: z
    .union([z.string().trim().max(FIELD_LIMITS.noteTitle), z.literal(""), z.null()])
    .optional()
    .transform((v) => (v === "" || v == null ? null : v)),
  body: z.string().trim().min(1).max(FIELD_LIMITS.noteBody),
  kind: noteKindSchema.optional().default("NOTE"),
});

export const updateNoteSchema = z
  .object({
    title: z
      .union([z.string().trim().max(FIELD_LIMITS.noteTitle), z.literal(""), z.null()])
      .optional()
      .transform((v) =>
        v === undefined ? undefined : v === "" || v === null ? null : v,
      ),
    body: z.string().trim().min(1).max(FIELD_LIMITS.noteBody).optional(),
    kind: noteKindSchema.optional(),
  })
  .strict();

export type CreateNoteInput = z.input<typeof createNoteSchema>;
export type CreateNoteParsed = z.infer<typeof createNoteSchema>;
export type UpdateNoteInput = z.infer<typeof updateNoteSchema>;

export type NoteDTO = {
  id: string;
  project_id: string;
  title: string | null;
  body: string;
  kind: z.infer<typeof noteKindSchema>;
  created_at: string;
  updated_at: string;
};

export const createLinkSchema = z.object({
  kind: linkKindSchema,
  label: z
    .union([z.string().trim().max(FIELD_LIMITS.linkLabel), z.literal(""), z.null()])
    .optional()
    .transform((v) => (v === "" || v == null ? null : v)),
  url: httpUrlSchema,
  position: z.number().int().min(0).max(100000).optional().default(0),
});

export const updateLinkSchema = z
  .object({
    kind: linkKindSchema.optional(),
    label: z
      .union([z.string().trim().max(FIELD_LIMITS.linkLabel), z.literal(""), z.null()])
      .optional()
      .transform((v) =>
        v === undefined ? undefined : v === "" || v === null ? null : v,
      ),
    url: httpUrlSchema.optional(),
    position: z.number().int().min(0).max(100000).optional(),
  })
  .strict();

export type CreateLinkInput = z.input<typeof createLinkSchema>;
export type CreateLinkParsed = z.infer<typeof createLinkSchema>;
export type UpdateLinkInput = z.infer<typeof updateLinkSchema>;

export type ProjectLinkDTO = {
  id: string;
  project_id: string;
  kind: z.infer<typeof linkKindSchema>;
  label: string | null;
  url: string;
  position: number;
  created_at: string;
};

export const checkpointFieldsSchema = z.object({
  summary: z.string().max(4000).optional().default(""),
  last_verified_state: z.string().max(4000).optional().default(""),
  current_decision_summary: z.string().max(4000).optional().default(""),
  unresolved_items: z.string().max(4000).optional().default(""),
  exact_next_action: z.string().max(2000).optional().default(""),
  checkpoint_at: z.string().datetime({ offset: true }).optional(),
});

export const createCheckpointSchema = checkpointFieldsSchema;

export const pauseProjectSchema = checkpointFieldsSchema.extend({
  sync_next_action: z.boolean().optional().default(true),
});

export const resumeProjectSchema = z.object({
  lifecycle_state: resumeLifecycleSchema,
});

/** Reopen a CLOSED project into PLANNING or ACTIVE. */
export const reopenProjectSchema = resumeProjectSchema;

export const closeProjectSchema = z.object({}).strict();

export type CreateCheckpointInput = z.input<typeof createCheckpointSchema>;
export type CreateCheckpointParsed = z.infer<typeof createCheckpointSchema>;
export type PauseProjectInput = z.input<typeof pauseProjectSchema>;
export type PauseProjectParsed = z.infer<typeof pauseProjectSchema>;
export type ResumeProjectInput = z.infer<typeof resumeProjectSchema>;
export type ReopenProjectInput = z.infer<typeof reopenProjectSchema>;
export type CloseProjectInput = z.infer<typeof closeProjectSchema>;

export type CheckpointDTO = {
  id: string;
  project_id: string;
  summary: string;
  last_verified_state: string;
  current_decision_summary: string;
  unresolved_items: string;
  exact_next_action: string;
  checkpoint_at: string;
  created_at: string;
};

export type ResumeItemDTO = {
  project: ProjectDTO;
  latest_checkpoint: CheckpointDTO | null;
};

export const createTaskSchema = z.object({
  title: z.string().trim().min(1).max(FIELD_LIMITS.taskTitle),
  status: taskStatusSchema.optional().default("OPEN"),
  position: z.number().int().min(0).max(100000).optional(),
});

export const updateTaskSchema = z
  .object({
    title: z.string().trim().min(1).max(FIELD_LIMITS.taskTitle).optional(),
    status: taskStatusSchema.optional(),
    position: z.number().int().min(0).max(100000).optional(),
  })
  .strict();

export type CreateTaskInput = z.input<typeof createTaskSchema>;
export type CreateTaskParsed = z.infer<typeof createTaskSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;

export type TaskDTO = {
  id: string;
  project_id: string;
  title: string;
  status: z.infer<typeof taskStatusSchema>;
  position: number;
  created_at: string;
  completed_at: string | null;
  deleted_at: string | null;
  trash_expires_at: string | null;
};

/* —— Founder profile (single private row) —— */

export const FOUNDER_PROFILE_ID = "founder" as const;

export const updateFounderProfileSchema = z
  .object({
    display_name: z
      .string()
      .trim()
      .min(1, "Display name is required")
      .max(60, "Display name must be at most 60 characters"),
    role_title: z
      .string()
      .trim()
      .max(80, "Role title must be at most 80 characters")
      .optional()
      .default(""),
    short_bio: z
      .string()
      .trim()
      .max(280, "Short bio must be at most 280 characters")
      .optional()
      .default(""),
  })
  .strict();

export type UpdateFounderProfileInput = z.input<typeof updateFounderProfileSchema>;
export type UpdateFounderProfileParsed = z.infer<typeof updateFounderProfileSchema>;

export type FounderProfileDTO = {
  id: typeof FOUNDER_PROFILE_ID;
  display_name: string;
  role_title: string;
  short_bio: string;
  avatar_object_key: string | null;
  /** Private R2 key for custom app background (null = official theme bg). */
  background_object_key: string | null;
  /** JSON focal `{x,y,zoom}` for main landscape framing. */
  background_main_focal: string | null;
  /** JSON focal `{x,y,zoom}` for sidebar portrait framing. */
  background_sidebar_focal: string | null;
  created_at: string;
  updated_at: string;
};


export const globalNoteKindSchema = z.enum(["NOTE", "IDEA"]);

const optionalTag = z
  .union([z.string().trim().max(40), z.literal(""), z.null()])
  .optional()
  .transform((v) => (v === "" || v == null ? null : v));

const optionalProjectId = z
  .union([z.string().uuid(), z.literal(""), z.null()])
  .optional()
  .transform((v) => (v === "" || v == null ? null : v));

const noteAppearanceSchema = z.enum([
  "default",
  "amber",
  "orange",
  "rose",
  "purple",
  "blue",
  "cyan",
  "green",
  "stone",
  "custom",
]);

const noteCustomHexSchema = z
  .union([z.string().trim().regex(/^#[0-9a-fA-F]{6}$/), z.literal(""), z.null()])
  .optional()
  .transform((v) => {
    if (v === undefined) return undefined;
    if (v === "" || v === null) return null;
    return `#${v.slice(1).toLowerCase()}`;
  });

export const createGlobalNoteSchema = z.object({
  title: z.string().trim().max(300).optional().default(""),
  body: z.string().trim().max(20000).optional().default(""),
  tag: optionalTag,
  kind: globalNoteKindSchema.optional().default("NOTE"),
  pinned: z.boolean().optional().default(false),
  project_id: optionalProjectId,
  appearance: noteAppearanceSchema.optional().default("default"),
  appearance_custom_color: noteCustomHexSchema,
  label_ids: z.array(z.string().uuid()).max(40).optional().default([]),
});

export const updateGlobalNoteSchema = z
  .object({
    title: z.string().trim().max(300).optional(),
    body: z.string().trim().max(20000).optional(),
    tag: z
      .union([z.string().trim().max(40), z.literal(""), z.null()])
      .optional()
      .transform((v) =>
        v === undefined ? undefined : v === "" || v === null ? null : v,
      ),
    kind: globalNoteKindSchema.optional(),
    pinned: z.boolean().optional(),
    archived: z.boolean().optional(),
    project_id: z
      .union([z.string().uuid(), z.literal(""), z.null()])
      .optional()
      .transform((v) =>
        v === undefined ? undefined : v === "" || v === null ? null : v,
      ),
    appearance: noteAppearanceSchema.optional(),
    appearance_custom_color: noteCustomHexSchema,
    label_ids: z.array(z.string().uuid()).max(40).optional(),
    cover_object_key: z
      .union([z.string().min(1).max(500), z.literal(""), z.null()])
      .optional()
      .transform((v) =>
        v === undefined ? undefined : v === "" || v === null ? null : v,
      ),
  })
  .strict();

export type CreateGlobalNoteInput = z.input<typeof createGlobalNoteSchema>;
export type CreateGlobalNoteParsed = z.infer<typeof createGlobalNoteSchema>;
export type UpdateGlobalNoteParsed = z.infer<typeof updateGlobalNoteSchema>;

export type NoteLabelDTO = {
  id: string;
  name: string;
  created_at: string;
  updated_at: string;
};

export type GlobalNoteDTO = {
  id: string;
  title: string;
  body: string;
  tag: string | null;
  kind: "NOTE" | "IDEA";
  pinned: boolean;
  archived: boolean;
  project_id: string | null;
  cover_object_key: string | null;
  appearance: string;
  appearance_custom_color: string | null;
  labels: NoteLabelDTO[];
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  trash_expires_at: string | null;
};

export const createNoteLabelSchema = z.object({
  name: z.string().trim().min(1).max(40),
});

export const updateNoteLabelSchema = z
  .object({
    name: z.string().trim().min(1).max(40),
  })
  .strict();

export type CreateNoteLabelParsed = z.infer<typeof createNoteLabelSchema>;
export type UpdateNoteLabelParsed = z.infer<typeof updateNoteLabelSchema>;

export const createInboxItemSchema = z.object({
  title: z.string().trim().min(1).max(500),
  project_id: optionalProjectId,
});

export const updateInboxItemSchema = z
  .object({
    title: z.string().trim().min(1).max(500).optional(),
    status: taskStatusSchema.optional(),
    project_id: z
      .union([z.string().uuid(), z.literal(""), z.null()])
      .optional()
      .transform((v) =>
        v === undefined ? undefined : v === "" || v === null ? null : v,
      ),
  })
  .strict();

export type CreateInboxItemParsed = z.infer<typeof createInboxItemSchema>;
export type UpdateInboxItemParsed = z.infer<typeof updateInboxItemSchema>;

export type InboxItemDTO = {
  id: string;
  title: string;
  status: z.infer<typeof taskStatusSchema>;
  project_id: string | null;
  created_at: string;
  completed_at: string | null;
};

export const focalPointSchema = z
  .object({
    x: z.number().min(0).max(1),
    y: z.number().min(0).max(1),
    zoom: z.number().min(1).max(3),
  })
  .strict();

export const updateBackgroundFocalSchema = z
  .object({
    background_main_focal: focalPointSchema.nullable().optional(),
    background_sidebar_focal: focalPointSchema.nullable().optional(),
  })
  .strict();

export type UpdateBackgroundFocalParsed = z.infer<
  typeof updateBackgroundFocalSchema
>;


/* —— Prompt Lab —— */

const promptTargetAiSchema = z.enum([
  "Generic",
  "ChatGPT",
  "Claude",
  "Gemini",
  "Grok",
  "Codex",
  "Image",
  "Video",
  "Other",
] as const);

const promptCategorySchema = z.enum([
  "Coding",
  "Research",
  "Writing",
  "Business",
  "Image",
  "Video",
  "Agent",
  "System",
  "Productivity",
  "Other",
] as const);

function dedupePromptTags(tags: string[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of tags) {
    const t = item.trim();
    if (!t) continue;
    const key = t.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(t);
  }
  return out;
}

const promptTagItemSchema = z
  .string()
  .trim()
  .min(1)
  .max(FIELD_LIMITS.promptTag, `Tag must be at most ${FIELD_LIMITS.promptTag} characters`);

const promptVariantsSchema = z
  .record(z.string(), z.string().max(FIELD_LIMITS.promptBody))
  .optional()
  .default({});

export const createPromptSchema = z
  .object({
    title: z.string().trim().max(FIELD_LIMITS.promptTitle).optional().default(""),
    body: z
      .string()
      .trim()
      .min(1, "Prompt body is required")
      .max(FIELD_LIMITS.promptBody),
    target_ai: promptTargetAiSchema.optional().default("Generic"),
    category: promptCategorySchema.optional().default("Other"),
    tags: z
      .array(promptTagItemSchema)
      .max(FIELD_LIMITS.promptTagsMax)
      .optional()
      .default([])
      .transform((v) => dedupePromptTags(v)),
    notes: z.string().trim().max(FIELD_LIMITS.promptNotes).optional().default(""),
    pinned: z.boolean().optional().default(false),
    archived: z.boolean().optional().default(false),
    collection_id: z
      .union([z.string().trim().min(1).max(80), z.null()])
      .optional()
      .default(null),
    project_id: z
      .union([z.string().uuid(), z.null()])
      .optional()
      .default(null),
    variants: promptVariantsSchema,
  })
  .strict();

export const updatePromptSchema = z
  .object({
    title: z.string().trim().max(FIELD_LIMITS.promptTitle).optional(),
    body: z.string().trim().min(1).max(FIELD_LIMITS.promptBody).optional(),
    target_ai: promptTargetAiSchema.optional(),
    category: promptCategorySchema.optional(),
    tags: z
      .array(promptTagItemSchema)
      .max(FIELD_LIMITS.promptTagsMax)
      .optional()
      .transform((v) => (v === undefined ? undefined : dedupePromptTags(v))),
    notes: z.string().trim().max(FIELD_LIMITS.promptNotes).optional(),
    pinned: z.boolean().optional(),
    archived: z.boolean().optional(),
    collection_id: z.union([z.string().trim().min(1).max(80), z.null()]).optional(),
    project_id: z.union([z.string().uuid(), z.null()]).optional(),
    variants: z.record(z.string(), z.string().max(FIELD_LIMITS.promptBody)).optional(),
  })
  .strict();

export const createPromptCollectionSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Collection name is required")
      .max(FIELD_LIMITS.promptCollectionName),
  })
  .strict();

export const updatePromptCollectionSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Collection name is required")
      .max(FIELD_LIMITS.promptCollectionName),
  })
  .strict();

export const bulkPromptsSchema = z
  .object({
    ids: z.array(z.string().trim().min(1).max(80)).min(1).max(100),
    action: z.enum([
      "archive",
      "unarchive",
      "trash",
      "restore",
      "tag_add",
      "tag_remove",
      "move_collection",
    ]),
    tags: z.array(promptTagItemSchema).max(FIELD_LIMITS.promptTagsMax).optional(),
    collection_id: z.union([z.string().trim().min(1).max(80), z.null()]).optional(),
  })
  .strict();

export type CreatePromptInput = z.input<typeof createPromptSchema>;
export type CreatePromptParsed = z.infer<typeof createPromptSchema>;
export type UpdatePromptParsed = z.infer<typeof updatePromptSchema>;
export type CreatePromptCollectionParsed = z.infer<typeof createPromptCollectionSchema>;
export type UpdatePromptCollectionParsed = z.infer<typeof updatePromptCollectionSchema>;
export type BulkPromptsParsed = z.infer<typeof bulkPromptsSchema>;

export type PromptCollectionDTO = {
  id: string;
  name: string;
  created_at: string;
  updated_at: string;
};

export type PromptVersionDTO = {
  id: string;
  prompt_id: string;
  version_number: number;
  title: string;
  body: string;
  target_ai: z.infer<typeof promptTargetAiSchema>;
  category: z.infer<typeof promptCategorySchema>;
  tags: string[];
  notes: string;
  variants: Record<string, string>;
  source: string;
  created_at: string;
};

export type PromptDTO = {
  id: string;
  title: string;
  body: string;
  target_ai: z.infer<typeof promptTargetAiSchema>;
  category: z.infer<typeof promptCategorySchema>;
  tags: string[];
  notes: string;
  pinned: boolean;
  archived: boolean;
  collection_id: string | null;
  /** Optional linked project (Batch 3 — 3I). */
  project_id: string | null;
  use_count: number;
  last_used_at: string | null;
  last_copied_at: string | null;
  variants: Record<string, string>;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  trash_expires_at: string | null;
};
