/**
 * The building blocks of the PRETEND stories. A step is one live update, sent
 * `afterMs` after the one before it.
 */
import type {
  Assumption,
  EventPayloads,
  EventType,
  Finding,
  Task,
  TaskStatus,
  Understanding,
} from "@atom/contracts";

type EventStep = {
  [Type in EventType]: { afterMs: number; type: Type; payload: EventPayloads[Type] };
}[EventType];

/** What changes in the understanding. Worked out late, so it keeps the user's own edits. */
export type Patch = {
  goal?: string;
  addDecisions?: string[];
  removeDecisions?: string[];
  addQuestions?: string[];
  removeQuestions?: string[];
  addAssumptions?: Assumption[];
  setAssumptions?: Record<string, Partial<Assumption>>;
  /** Changes one decision or question where it stands. An empty `to` removes it. */
  rewrite?: { from: string; to: string };
};

type UnderstandStep = { afterMs: number; type: "understand"; change: string; patch: Patch };

export type Step = EventStep | UnderstandStep;

export function applyPatch(before: Understanding, patch: Patch): Understanding {
  const { from, to = "" } = patch.rewrite ?? {};
  const edit = (items: string[], remove: string[] = [], add: string[] = []) => [
    ...items.flatMap((item) => (item !== from ? item : to || [])).filter((item) => !remove.includes(item) && !add.includes(item)),
    ...add,
  ];
  return {
    ...before,
    goal: patch.goal ?? before.goal,
    decisions: edit(before.decisions, patch.removeDecisions, patch.addDecisions),
    open_questions: edit(before.open_questions, patch.removeQuestions, patch.addQuestions),
    assumptions: [
      ...before.assumptions.map((item) => ({ ...item, ...patch.setAssumptions?.[item.id] })),
      ...(patch.addAssumptions ?? []).filter(
        (added) => !before.assumptions.some((item) => item.id === added.id),
      ),
    ],
    version: before.version + 1,
  };
}

/** The task a step is about, if it is about one. */
export function taskOf(step: Step): string | null {
  if (step.type === "understand") return null;
  if (step.type === "finding.created") return step.payload.finding.task_id;
  return "task_id" in step.payload ? step.payload.task_id : null;
}

export function makeTask(
  id: string,
  plan_id: string,
  title: string,
  instructions: string,
  more: Partial<Pick<Task, "agent_kind" | "depends_on" | "assumption_ids">> = {},
): Task {
  return {
    id,
    plan_id,
    title,
    instructions,
    depends_on: [],
    assumption_ids: [],
    status: "queued",
    agent_kind: "research",
    ...more,
  };
}

export function makeFinding(
  task_id: string,
  day: string,
  source: string,
  summary: string,
  quote: string,
  assumption_ids: string[] = [],
): Finding {
  return {
    id: `find-${source}`,
    task_id,
    summary,
    evidence: [
      { quote, source_url: `https://example.com/${source}`, retrieved_at: `${day}T09:30:00Z` },
    ],
    assumption_ids,
    validity: "current",
  };
}

export const started = (task_id: string, task?: Task): Step => ({
  afterMs: 1500,
  type: "task.started",
  payload: { task_id, task },
});

export const progress = (task_id: string, note: string, status?: TaskStatus): Step => ({
  afterMs: 2200,
  type: "task.progress",
  payload: { task_id, note, status },
});

export const asked = (task_id: string, question: string): Step => ({
  afterMs: 2500,
  type: "task.needs_input",
  payload: { task_id, question },
});

export const completed = (task_id: string): Step => ({
  afterMs: 2500,
  type: "task.completed",
  payload: { task_id },
});

export const failed = (task_id: string, reason: string): Step => ({
  afterMs: 2500,
  type: "task.failed",
  payload: { task_id, reason },
});

export const found = (finding: Finding, staleReason?: string): Step => ({
  afterMs: 2200,
  type: "finding.created",
  payload: {
    finding: staleReason
      ? { ...finding, validity: "stale", validity_reason: staleReason }
      : finding,
  },
});

export const surfaced = (finding_id: string, assumption_id: string | null, why: string): Step => ({
  afterMs: 1500,
  type: "finding.surfaced",
  payload: { finding_id, assumption_id, why },
});

export const understand = (change: string, patch: Patch): Step => ({
  afterMs: 900,
  type: "understand",
  change,
  patch,
});
