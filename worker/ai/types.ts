import type { AiAssistMode, AiAssistScope, AssistHistoryTurn } from "../../src/lib/ai";
import type { ActivityEventDTO } from "../../src/lib/activity";
import type {
  CheckpointDTO,
  NoteDTO,
  ProjectDTO,
  TaskDTO,
} from "../../src/lib/validation";
import type { FreeProviderId } from "./models";

export type GlobalIndexProject = {
  id: string;
  name: string;
  lifecycle_state: string;
  priority: string;
  current_state: string;
  next_action: string;
  blocker: string;
  needs_attention: boolean;
  open_task_count: number;
  updated_at: string;
};

export type LocalProjectBundle = {
  project: ProjectDTO;
  openTasks: TaskDTO[];
  doneTasks: TaskDTO[];
  notes: NoteDTO[];
  updates: ActivityEventDTO[];
  latestCheckpoint: CheckpointDTO | null;
};

export type ChatMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

export type RouterRequest = {
  env: Env;
  messages: ChatMessage[];
  /** Full context block (CF). */
  dataBlock: string;
  mode: AiAssistMode;
  scope: AiAssistScope;
  message?: string;
  stream: boolean;
  history: AssistHistoryTurn[];
  projectBundle?: LocalProjectBundle | null;
  globalProjects?: GlobalIndexProject[];
};

export type RouterSuccess = {
  ok: true;
  provider: FreeProviderId;
  stream: ReadableStream<Uint8Array>;
  fallbackLabel?: string;
};
