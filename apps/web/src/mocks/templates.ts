/**
 * PRETEND plans for brand-new conversations. A few keywords pick one of these.
 * The findings are made up, like everything else in this folder.
 */
import type { Task, Understanding } from "@atom/contracts";
import type { Script } from "./director";
import {
  asked,
  completed,
  found,
  makeFinding,
  makeTask,
  progress,
  started,
  surfaced,
  understand,
  type Step,
} from "./steps";

type TemplateTask = {
  key: string;
  title: string;
  instructions: string;
  kind?: "planning" | "writing";
  after?: string[];
  note: string;
  question?: string;
  finding?: { source: string; summary: string; quote: string; why: string };
};

type Template = {
  keywords: RegExp;
  assumption: string;
  openQuestion: string;
  /** Takes the place of `openQuestion` once the user has answered. */
  answered: string;
  tasks: TemplateTask[];
};

const templates: Record<string, Template> = {
  trip: {
    keywords: /\b(trips?|travel|holidays?|vacation|visit|offsite|weekend)\b/i,
    assumption: "Everyone can travel on the same days",
    openQuestion: "What's the budget per person?",
    answered: "It fits the budget you told me",
    tasks: [
      {
        key: "places",
        title: "Compare places to go",
        instructions: "Find three places that fit what you told me.",
        note: "2 of 3 places compared",
        finding: {
          source: "group-trip-guide",
          summary: "Places less than three hours away leave the most time together.",
          quote: "Groups enjoyed short journeys more than famous places.",
          why: "Where you go decides everything that comes after it.",
        },
      },
      {
        key: "stay",
        title: "Find somewhere to stay",
        instructions: "Look for rooms that fit the whole group.",
        after: ["places"],
        note: "Looking for rooms that match your answer",
        question: "How much do you want to spend per person?",
      },
      {
        key: "plan",
        title: "Draft the daily plan",
        instructions: "Write a relaxed plan for each day.",
        kind: "writing",
        after: ["places", "stay"],
        note: "First day planned",
      },
    ],
  },
  study: {
    keywords: /\b(study|studying|exams?|learn|course|revision|revise)\b/i,
    assumption: "You can study a little every day",
    openQuestion: "Which subject is hardest?",
    answered: "The hardest subject you named comes first",
    tasks: [
      {
        key: "methods",
        title: "Find what works",
        instructions: "Look for study methods with good evidence.",
        note: "3 studies read",
        finding: {
          source: "practice-test-study",
          summary: "Practice tests help more than reading notes again.",
          quote: "The practice group remembered far more a week later.",
          why: "It decides what a normal study day looks like.",
        },
      },
      {
        key: "topics",
        title: "Sort the topics",
        instructions: "Put the hardest topics first.",
        kind: "planning",
        note: "Sorting topics with your answer",
        question: "Which subject is hardest for you?",
      },
      {
        key: "plan",
        title: "Make the weekly plan",
        instructions: "Spread the topics over your weeks.",
        kind: "planning",
        after: ["methods", "topics"],
        note: "First two weeks planned",
      },
    ],
  },
  choice: {
    keywords: /\b(compare|choose|buy|best|laptops?|phones?|which|versus|vs)\b/i,
    assumption: "You want to buy it new",
    openQuestion: "What's your budget?",
    answered: "It fits the budget you told me",
    tasks: [
      {
        key: "needs",
        title: "List what matters",
        instructions: "Turn what you told me into a checklist.",
        kind: "planning",
        note: "Checklist half done",
      },
      {
        key: "reviews",
        title: "Read reviews",
        instructions: "Find what people like and dislike after a year.",
        note: "12 reviews read",
        finding: {
          source: "one-year-reviews",
          summary: "After a year, people care most about battery life.",
          quote: "Battery life came up twice as often as speed.",
          why: "It changes which ones belong on your shortlist.",
        },
      },
      {
        key: "compare",
        title: "Compare three options",
        instructions: "Put the best three side by side.",
        after: ["needs", "reviews"],
        note: "Comparing options in your budget",
        question: "What's the most you want to spend?",
      },
    ],
  },
  general: {
    keywords: /(?:)/,
    assumption: "You're starting from scratch",
    openQuestion: "When does it need to be ready?",
    answered: "It's ready by the date you told me",
    tasks: [
      {
        key: "examples",
        title: "Look at good examples",
        instructions: "See how other people did something similar.",
        note: "4 examples found",
        finding: {
          source: "project-starts",
          summary: "Projects that start small get finished more often.",
          quote: "A small first version doubled the chance of finishing.",
          why: "It decides how big the first version should be.",
        },
      },
      {
        key: "options",
        title: "Compare the options",
        instructions: "List the ways to do it, with good and bad points.",
        note: "Comparing options that fit your date",
        question: "When does it need to be ready?",
      },
      {
        key: "draft",
        title: "Draft a first version",
        instructions: "Write something you can react to.",
        kind: "writing",
        after: ["examples", "options"],
        note: "Outline written",
      },
    ],
  },
};

export function pickTemplate(text: string): string {
  return Object.keys(templates).find((name) => templates[name].keywords.test(text)) ?? "general";
}

/** The research relies on this one. It stops being true when the direction changes. */
export const FIRST_ASSUMPTION = "asm-start";

export function firstUnderstanding(
  conversation_id: string,
  template: string,
  goal: string,
  version: number,
): Understanding {
  const { assumption, openQuestion } = templates[template];
  return {
    conversation_id,
    goal,
    decisions: [],
    open_questions: [openQuestion],
    assumptions: [{ id: FIRST_ASSUMPTION, text: assumption, status: "assumed" }],
    version,
  };
}

const taskId = (planId: string, key: string) => `${planId}-${key}`;

export function templateTasks(planId: string, template: string): Task[] {
  return templates[template].tasks.map((task) =>
    makeTask(taskId(planId, task.key), planId, task.title, task.instructions, {
      agent_kind: task.kind ?? "research",
      depends_on: task.after?.map((key) => taskId(planId, key)) ?? [],
      assumption_ids: task.kind ? [] : [FIRST_ASSUMPTION],
    }),
  );
}

/** Plays the tasks in order. Whatever follows a question waits for the answer. */
export function templateScript(planId: string, template: string): Script {
  const { tasks, openQuestion, answered } = templates[template];
  const day = new Date().toISOString().slice(0, 10);
  const queue: Step[] = [];
  const afterAnswer: Record<string, Step[]> = {};
  let steps = queue;

  for (const task of tasks) {
    const id = taskId(planId, task.key);
    steps.push(started(id));
    if (task.question) {
      steps.push(asked(id, task.question));
      steps = afterAnswer[id] = [
        understand("Plan updated: you answered a question.", {
          removeQuestions: [openQuestion],
          addDecisions: [answered],
        }),
      ];
    }
    steps.push(progress(id, task.note, "running"));
    if (task.finding) {
      const { source, summary, quote, why } = task.finding;
      const finding = makeFinding(id, day, source, summary, quote, [FIRST_ASSUMPTION]);
      steps.push(found(finding), surfaced(finding.id, FIRST_ASSUMPTION, why));
    }
    steps.push(completed(id));
  }
  return { queue, afterAnswer };
}
