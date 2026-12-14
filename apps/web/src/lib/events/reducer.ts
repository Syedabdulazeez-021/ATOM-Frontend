import type {
  ConversationDetail,
  Event,
  Finding,
  FindingChoice,
  Plan,
  Task,
  TaskEffect,
  TaskStatus,
  Understanding,
} from "@atom/contracts";

export type Activity = { id: string; text: string; created_at: string; isLive: boolean };

/** A plan with the tasks it was last sent with. */
export type PlanItem = { plan: Plan; tasks: Task[]; created_at: string };

/** A change of direction, and what it did to the work. */
export type Change = {
  id: string;
  summary: string;
  tasks: TaskEffect[];
  staleFindingIds: string[];
  created_at: string;
};

/** A finding the user should decide about now. `choice` is null until they do. */
export type Surfaced = {
  findingId: string;
  assumptionId: string | null;
  why: string;
  choice: FindingChoice | null;
  created_at: string;
};

export type ConversationState = {
  plans: PlanItem[];
  tasks: Task[];
  findings: Finding[];
  surfaced: Surfaced[];
  changes: Change[];
  understanding: Understanding | null;
  /** The newest progress note, question or failure reason, by task id. */
  notes: Record<string, string>;
  /** Newest first. */
  activity: Activity[];
  /** How many updates of each kind have arrived, for the "new" counts. */
  updates: { work: number; findings: number; understood: number };
  seenEventIds: string[];
};

export function createState(detail: ConversationDetail): ConversationState {
  const updates = { work: 0, findings: 0, understood: 0 };
  const saved = detail.history.reduce<ConversationState>(applyEvent, {
    plans: [],
    tasks: detail.tasks,
    findings: detail.findings,
    surfaced: [],
    changes: [],
    understanding: detail.understanding,
    notes: {},
    activity: [],
    updates,
    seenEventIds: [],
  });
  // Saved updates aren't news, so they don't count as "new".
  return {
    ...saved,
    updates,
    activity: saved.activity.map((item) => ({ ...item, isLive: false })),
  };
}

/** Turns one live update into the new state of the conversation. */
export function applyEvent(state: ConversationState, event: Event): ConversationState {
  // The same update can arrive twice after a reconnect.
  if (state.seenEventIds.includes(event.id)) return state;
  const next = { ...state, seenEventIds: [...state.seenEventIds, event.id] };

  switch (event.type) {
    case "plan.updated":
      return updatePlan(next, event, event.payload.plan, event.payload.tasks);
    case "task.started": {
      const { task_id, task } = event.payload;
      const isNew = task !== undefined && !next.tasks.some((known) => known.id === task_id);
      const withTask = isNew ? { ...next, tasks: [...next.tasks, task] } : next;
      return updateTask(withTask, event, task_id, "running", "", "Started");
    }
    case "task.progress": {
      const { task_id, note, status = "running" } = event.payload;
      return updateTask(next, event, task_id, status, note, note);
    }
    case "task.needs_input": {
      const { task_id, question } = event.payload;
      return updateTask(next, event, task_id, "needs_input", question, `Asked you: ${question}`);
    }
    case "task.completed":
      return updateTask(next, event, event.payload.task_id, "done", "", "Done");
    case "task.failed": {
      const { task_id, reason } = event.payload;
      return updateTask(next, event, task_id, "failed", reason, `Failed. ${reason}`);
    }
    case "understanding.updated":
      return {
        ...next,
        understanding: event.payload.understanding,
        activity: [toActivity(event, event.payload.change), ...next.activity],
        updates: { ...next.updates, understood: next.updates.understood + 1 },
      };
    case "finding.created": {
      const { finding } = event.payload;
      const isKnown = next.findings.some((known) => known.id === finding.id);
      return {
        ...next,
        findings: isKnown
          ? next.findings.map((known) => (known.id === finding.id ? finding : known))
          : [finding, ...next.findings],
        activity: [
          toActivity(event, `${findingChange(finding, isKnown)}: ${finding.summary}`),
          ...next.activity,
        ],
        updates: { ...next.updates, findings: next.updates.findings + 1 },
      };
    }
    case "finding.surfaced": {
      const { finding_id, assumption_id, why } = event.payload;
      return {
        ...next,
        surfaced: [
          ...next.surfaced.filter((item) => item.findingId !== finding_id),
          {
            findingId: finding_id,
            assumptionId: assumption_id,
            why,
            choice: null,
            created_at: event.created_at,
          },
        ],
        activity: [toActivity(event, "A finding needs your decision"), ...next.activity],
      };
    }
    case "finding.resolved": {
      const { finding_id, choice } = event.payload;
      return {
        ...next,
        surfaced: next.surfaced.map((item) =>
          item.findingId === finding_id ? { ...item, choice } : item,
        ),
        activity: [
          toActivity(event, choice === "used" ? "You used a finding" : "You dismissed a finding"),
          ...next.activity,
        ],
      };
    }
    case "direction.changed": {
      const { summary, tasks, stale_finding_ids } = event.payload;
      return {
        ...next,
        changes: [
          ...next.changes,
          {
            id: event.id,
            summary,
            tasks,
            staleFindingIds: stale_finding_ids,
            created_at: event.created_at,
          },
        ],
        activity: [toActivity(event, summary), ...next.activity],
      };
    }
    // A newer engine may send types this version doesn't know. Skip them.
    default:
      return next;
  }
}

const planChange: Record<Plan["status"], string> = {
  proposed: "A plan is ready for you to check",
  approved: "You approved the plan",
  superseded: "The plan was replaced",
  cancelled: "You cancelled the plan",
};

function updatePlan(
  state: ConversationState,
  event: Event,
  plan: Plan,
  tasks: Task[],
): ConversationState {
  const isKnown = state.plans.some((item) => item.plan.id === plan.id);
  const isApproved = plan.status === "approved";
  return {
    ...state,
    plans: isKnown
      ? state.plans.map((item) => (item.plan.id === plan.id ? { ...item, plan, tasks } : item))
      : [...state.plans, { plan, tasks, created_at: event.created_at }],
    // Tasks only become work once the user approves them.
    tasks: isApproved
      ? [...state.tasks.filter((task) => task.plan_id !== plan.id), ...tasks]
      : state.tasks,
    activity: [toActivity(event, planChange[plan.status]), ...state.activity],
    updates: { ...state.updates, work: state.updates.work + (isApproved ? 1 : 0) },
  };
}

function findingChange(finding: Finding, isKnown: boolean): string {
  if (finding.validity !== "current") return "Finding out of date";
  return isKnown ? "Finding updated" : "New finding";
}

function updateTask(
  state: ConversationState,
  event: Event,
  taskId: string,
  status: TaskStatus,
  note: string,
  change: string,
): ConversationState {
  const title = state.tasks.find((task) => task.id === taskId)?.title ?? "Task";
  return {
    ...state,
    tasks: state.tasks.map((task) => (task.id === taskId ? { ...task, status } : task)),
    notes: { ...state.notes, [taskId]: note },
    activity: [toActivity(event, `${title}: ${change}`), ...state.activity],
    updates: { ...state.updates, work: state.updates.work + 1 },
  };
}

function toActivity(event: Event, text: string): Activity {
  return { id: event.id, text, created_at: event.created_at, isLive: true };
}
