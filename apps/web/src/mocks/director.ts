/**
 * PRETEND engine, the part that decides what happens next. It looks for simple
 * keywords. There is no AI here.
 */
import type { Correction, Finding, Task } from "@atom/contracts";
import type { ConversationState } from "@/lib/events/reducer";
import type { Change } from "./samples";
import { completed, found, progress, started, taskOf, understand, type Step } from "./steps";
import { FIRST_ASSUMPTION } from "./templates";

/** What is still to come, and what waits for an answer, by task id. */
export type Script = { queue: Step[]; afterAnswer: Record<string, Step[]> };

const changeWords =
  /\b(actually|instead|change of plan|change the plan|changed my mind|no longer|any\s?more|rather than)\b/i;

export function isNewDirection(text: string, more?: RegExp): boolean {
  return changeWords.test(text) || more?.test(text) === true;
}

const isOpen = (task: Task) => task.status !== "failed" && task.status !== "cancelled";
const isResearch = (task: Task) => task.agent_kind === "research";

/** The same reason for several tasks or findings, by id. */
function reasons(items: { id: string }[], reason: string): Record<string, string> {
  return Object.fromEntries(items.map(({ id }) => [id, reason]));
}

/** For conversations without a change of their own. */
export function generalChange(state: ConversationState, text: string): Change {
  const open = state.tasks.filter(isOpen);
  // Plans and drafts have to fit the new direction. So does unfinished research.
  const affected = open.filter((task) => !isResearch(task) || task.status !== "done");
  return {
    summary: "I changed the plan to fit what you just told me.",
    patch: {
      addDecisions: [`You said: ${text}`],
      setAssumptions: { [FIRST_ASSUMPTION]: { status: "rejected" } },
    },
    stop: {},
    revise: reasons(affected, "Doing it again for the new direction."),
    stale: reasons(
      state.findings.filter((finding) => finding.assumption_ids.includes(FIRST_ASSUMPTION)),
      "It was about your first idea.",
    ),
  };
}

/** The user fixed something ATOM understood. Work that relied on it changes too. */
export function correctionChange(state: ConversationState, correction: Correction): Change {
  const text = correction.text.trim();
  const nothing = { stop: {}, revise: {}, stale: {} };
  const redoing = "Doing it again with your correction.";

  if (correction.item === "open_question") {
    return {
      ...nothing,
      summary: "you corrected a question.",
      patch: { rewrite: { from: correction.from, to: text } },
    };
  }

  if (correction.item === "assumption") {
    const { id, status } = correction;
    const before = state.understanding?.assumptions.find((item) => item.id === id);
    const patch = { setAssumptions: { [id]: { text, status } } };
    const isWrong = status === "rejected";
    if (!isWrong && before?.text === text) {
      return { ...nothing, summary: "you confirmed an assumption.", patch };
    }

    const relying = state.tasks.filter((task) => isOpen(task) && task.assumption_ids.includes(id));
    const reliedOn = `It relied on this: ${before?.text ?? text}.`;
    return {
      summary: "Thanks, I corrected that and checked the work that relied on it.",
      patch,
      // Research into something untrue is pointless. Plans and drafts can be fixed.
      stop: isWrong ? reasons(relying.filter(isResearch), reliedOn) : {},
      revise: reasons(isWrong ? relying.filter((task) => !isResearch(task)) : relying, redoing),
      stale: reasons(
        state.findings.filter((finding) => finding.assumption_ids.includes(id)),
        reliedOn,
      ),
    };
  }

  // Goals and decisions shape the plans and drafts, not the research.
  return {
    ...nothing,
    summary: "Thanks, I corrected that and I'm updating the work it changes.",
    patch:
      correction.item === "goal"
        ? { goal: text }
        : { rewrite: { from: correction.from, to: text } },
    revise: reasons(
      state.tasks.filter((task) => isOpen(task) && !isResearch(task)),
      redoing,
    ),
  };
}

/** Turns a change into live updates, and drops whatever no longer makes sense. */
export function changeScript(state: ConversationState, change: Change, script: Script): Script {
  const open = state.tasks.filter(isOpen);
  const stopped = open.filter((task) => task.id in change.stop);
  // Research first, because the plans and drafts build on it.
  const revised = open
    .filter((task) => task.id in change.revise)
    .sort((a, b) => Number(isResearch(b)) - Number(isResearch(a)));
  const kept = open.filter((task) => !stopped.includes(task) && !revised.includes(task));
  const stale = state.findings.filter(
    (finding) => finding.validity === "current" && finding.id in change.stale,
  );

  const changedIds = new Set([...stopped, ...revised].map((task) => task.id));
  const remains = (step: Step) => {
    if (step.type === "finding.surfaced") return !(step.payload.finding_id in change.stale);
    const taskId = taskOf(step);
    return taskId === null || !changedIds.has(taskId);
  };

  const summary: Step = {
    afterMs: 700,
    type: "direction.changed",
    payload: {
      summary: change.summary,
      tasks: [
        ...kept.map((task) => ({
          task_id: task.id,
          effect: "kept" as const,
          reason: change.keep?.[task.id] ?? "Still useful.",
        })),
        ...revised.map((task) => ({
          task_id: task.id,
          effect: "revised" as const,
          reason: change.revise[task.id],
        })),
        ...stopped.map((task) => ({
          task_id: task.id,
          effect: "stopped" as const,
          reason: change.stop[task.id],
        })),
      ],
      stale_finding_ids: stale.map((finding) => finding.id),
    },
  };
  const hasEffects = changedIds.size > 0 || stale.length > 0;
  // Using a finding made it a decision. An old finding takes that decision with it.
  const patch = {
    ...change.patch,
    removeDecisions: [
      ...(change.patch.removeDecisions ?? []),
      ...stale.map((finding) => finding.summary),
    ],
  };

  return {
    queue: [
      ...(hasEffects ? [summary] : []),
      understand(hasEffects ? "ATOM's notes are updated" : `Notes updated: ${change.summary}`, patch),
      ...stopped.map((task) => soon(progress(task.id, change.stop[task.id], "cancelled"))),
      ...stale.map((finding) => soon(found(finding, change.stale[finding.id]))),
      ...revised.map((task) => soon(progress(task.id, change.revise[task.id], "queued"))),
      ...revised.flatMap((task) => run(task, change.revise[task.id], change.finds?.[task.id])),
      ...(change.then ?? []),
      ...script.queue.filter(remains),
    ],
    afterAnswer: Object.fromEntries(
      Object.entries(script.afterAnswer)
        .filter(([taskId]) => !changedIds.has(taskId))
        .map(([taskId, steps]) => [taskId, steps.filter(remains)]),
    ),
  };
}

/** The story of an approved plan, for exactly the tasks the user left in it. */
export function approvalScript(script: Script, tasks: Task[]): Script {
  const ids = new Set(tasks.map((task) => task.id));
  const all = [...script.queue, ...Object.values(script.afterAnswer).flat()];
  const findingIds = new Set(
    all.flatMap((step) =>
      step.type === "finding.created" && ids.has(step.payload.finding.task_id)
        ? step.payload.finding.id
        : [],
    ),
  );
  const remains = (step: Step) => {
    if (step.type === "finding.surfaced") return findingIds.has(step.payload.finding_id);
    const taskId = taskOf(step);
    return taskId === null || ids.has(taskId);
  };

  const queue = script.queue.filter(remains);
  const afterAnswer: Record<string, Step[]> = {};
  for (const [taskId, steps] of Object.entries(script.afterAnswer)) {
    if (ids.has(taskId)) afterAnswer[taskId] = steps.filter(remains);
    // Nobody will ask that question now, so the steps behind it shouldn't wait.
    else queue.push(...steps.filter((step) => step.type !== "understand" && remains(step)));
  }

  const known = new Set(all.map(taskOf));
  const added = tasks.filter((task) => !known.has(task.id));
  return { queue: [...queue, ...added.flatMap((task) => run(task, "Working on it"))], afterAnswer };
}

const soon = (step: Step): Step => ({ ...step, afterMs: 600 });

function run(task: Task, note: string, finding?: Finding): Step[] {
  return [
    started(task.id),
    progress(task.id, note),
    ...(finding ? [found(finding)] : []),
    completed(task.id),
  ];
}
