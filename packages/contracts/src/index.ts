/**
 * DRAFT: these shapes are a proposal and still need the team's agreement.
 *
 * They describe the data that the web app and the backend pass to each other.
 * All `created_at` and `retrieved_at` values are ISO 8601 strings in UTC.
 */

export type Conversation = {
  id: string;
  user_id: string;
  title: string;
  created_at: string;
};

export type Message = {
  id: string;
  conversation_id: string;
  role: "user" | "atom";
  text: string;
  /** Names only for now. To agree: how the files themselves are sent. */
  file_names?: string[];
  created_at: string;
};

/** To agree: the brief did not list the possible values for this one. */
export type AssumptionStatus = "assumed" | "confirmed" | "rejected";

export type Assumption = {
  id: string;
  text: string;
  status: AssumptionStatus;
};

/** What ATOM currently believes the user wants. `version` goes up on change. */
export type Understanding = {
  conversation_id: string;
  goal: string;
  decisions: string[];
  open_questions: string[];
  assumptions: Assumption[];
  version: number;
};

/**
 * A plan starts as "proposed" and its tasks wait until the user approves it.
 * PROPOSAL, Person 2 to confirm: "cancelled", for when the user says no.
 */
export type Plan = {
  id: string;
  conversation_id: string;
  understanding_version: number;
  status: "proposed" | "approved" | "superseded" | "cancelled";
};

export type TaskStatus =
  | "queued"
  | "running"
  | "done"
  | "failed"
  | "cancelled"
  | "needs_input";

export type Task = {
  id: string;
  plan_id: string;
  title: string;
  instructions: string;
  /** Ids of tasks that must finish first. */
  depends_on: string[];
  /** Ids of assumptions this task relies on. */
  assumption_ids: string[];
  status: TaskStatus;
  agent_kind: string;
};

export type Evidence = {
  quote: string;
  source_url: string;
  retrieved_at: string;
};

export type FindingValidity = "current" | "stale" | "superseded";

export type Finding = {
  id: string;
  task_id: string;
  summary: string;
  evidence: Evidence[];
  assumption_ids: string[];
  validity: FindingValidity;
  /** Why it is no longer current, in one sentence for the user. */
  validity_reason?: string;
};

/** What a change of direction, or a correction, did to one task. */
export type TaskEffect = {
  task_id: string;
  effect: "kept" | "revised" | "stopped";
  reason: string;
};

/**
 * What each event carries. To agree: the brief left `payload` open.
 *
 * PROPOSAL, the team to confirm. These are additions to the brief's list:
 * - `understanding.updated` carries the whole new understanding, and `change` says
 *   in one sentence what is different.
 * - `plan.updated` carries the plan with all its tasks. It is sent when a plan is
 *   proposed, approved, cancelled or replaced.
 * - `direction.changed` sums up what a change did. The single task and finding
 *   events still follow it.
 * - `finding.surfaced` asks the user to decide about a finding now, and
 *   `finding.resolved` says what they chose.
 *
 * The other event types have no way to say "task cancelled" or "finding
 * changed", so for now:
 * - `task.progress` can carry a new `status`, such as "cancelled".
 * - `finding.created` sent again with the same id replaces the old finding.
 * - `task.started` carries the whole `task` when the app hasn't seen it yet.
 * Separate `task.cancelled` and `finding.updated` events may be clearer. The team should decide.
 */
export type EventPayloads = {
  "plan.updated": { plan: Plan; tasks: Task[] };
  "task.started": { task_id: string; task?: Task };
  "task.progress": { task_id: string; note: string; status?: TaskStatus };
  "task.needs_input": { task_id: string; question: string };
  "task.completed": { task_id: string };
  "task.failed": { task_id: string; reason: string };
  "finding.created": { finding: Finding };
  "finding.surfaced": { finding_id: string; assumption_id: string | null; why: string };
  "finding.resolved": { finding_id: string; choice: FindingChoice };
  "understanding.updated": { understanding: Understanding; change: string };
  "direction.changed": { summary: string; tasks: TaskEffect[]; stale_finding_ids: string[] };
};

export type EventType = keyof EventPayloads;

/** Named `Event` in the team brief. Import it by name to avoid the DOM `Event`. */
export type Event = {
  [Type in EventType]: {
    id: string;
    conversation_id: string;
    type: Type;
    payload: EventPayloads[Type];
    created_at: string;
  };
}[EventType];

/**
 * PROPOSAL, Person 2 to confirm: what the web app sends to the engine.
 *
 * GET  /api/conversations                    -> Conversation[]
 * GET  /api/conversations/:id                -> ConversationDetail, or 404
 * POST /api/conversations                    <- { id, title }, -> Conversation
 * POST /api/conversations/:id/messages       <- MessageRequest, streams plain text
 * POST /api/plans/:id/approve                <- { tasks: Task[] }, as the user edited them
 * POST /api/plans/:id/cancel
 * POST /api/understanding/:id/correct        <- Correction (:id is the conversation)
 * POST /api/findings/:id/respond             <- { choice: FindingChoice }
 *
 * The answers to the last four arrive as events, so their responses can be empty.
 */
export type ConversationDetail = {
  conversation: Conversation;
  messages: Message[];
  understanding: Understanding | null;
  /** Tasks and findings as they were before anything in `history`. */
  tasks: Task[];
  findings: Finding[];
  /** Saved events, oldest first. */
  history: Event[];
};

/** Sending the same message `id` again asks for a new reply, not a second message. */
export type MessageRequest = {
  id: string;
  text: string;
  file_names?: string[];
  /** The task whose question this answers, if the user answered one directly. */
  answers_task_id?: string;
};

/** Decisions and questions have no id, so `from` holds the old text. Empty `text` removes it. */
export type Correction =
  | { item: "goal"; text: string }
  | { item: "decision" | "open_question"; from: string; text: string }
  | { item: "assumption"; id: string; text: string; status: AssumptionStatus };

export type FindingChoice = "used" | "dismissed";
