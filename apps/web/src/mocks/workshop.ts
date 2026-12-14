/**
 * FAKE example data. The people, sources and quotes are all made up.
 *
 * The main demo: ATOM proposes a plan for an in-person workshop, the user
 * approves it, and halfway through the workshop moves online.
 */
import type { Change, Sample } from "./samples";
import {
  asked,
  completed,
  failed,
  found,
  makeFinding,
  makeTask,
  progress,
  started,
  surfaced,
  understand,
} from "./steps";

const DAY = "2026-12-10";
const PLAN = "plan-workshop";
const FOOD_QUESTION = "Does anyone have food allergies?";
const FOOD_DECISION = "Lunch fits the food needs you told me";

const tasks = [
  makeTask("workshop-group", PLAN, "Learn about the group", "Find out how to get 30 beginners talking.", {
    assumption_ids: ["asm-beginner"],
  }),
  makeTask("workshop-venues", PLAN, "Compare venues", "Find venues that fit 30 people for one day.", {
    assumption_ids: ["asm-in-person"],
  }),
  makeTask("workshop-travel", PLAN, "Check travel costs", "Work out what it costs to bring everyone together.", {
    assumption_ids: ["asm-in-person"],
    depends_on: ["workshop-venues"],
  }),
  makeTask("workshop-lunch", PLAN, "Plan lunch", "Suggest a lunch that works for the whole group.", {
    assumption_ids: ["asm-in-person"],
    agent_kind: "planning",
  }),
  makeTask("workshop-agenda", PLAN, "Draft the agenda", "Write a beginner-friendly agenda with breaks and exercises.", {
    assumption_ids: ["asm-beginner"],
    depends_on: ["workshop-group"],
    agent_kind: "writing",
  }),
  makeTask("workshop-invite", PLAN, "Write the invitation", "Tell people when, where and what to bring.", {
    depends_on: ["workshop-venues", "workshop-agenda"],
    agent_kind: "writing",
  }),
];

const groupFinding = makeFinding(
  "workshop-group",
  DAY,
  "small-group-guide",
  "Groups of four or five get the most people talking.",
  "In groups of five or fewer, nearly everyone spoke.",
  ["asm-beginner"],
);

const venueFinding = makeFinding(
  "workshop-venues",
  DAY,
  "riverside-hall",
  "The Riverside Hall fits 30 people and is free in March.",
  "Main room seats 40. March dates available.",
  ["asm-in-person"],
);

const toolsTask = makeTask(
  "workshop-tools",
  PLAN,
  "Compare video call tools",
  "Compare tools that support small group rooms for 30 people.",
  { assumption_ids: ["asm-online"] },
);

const goOnline: Change = {
  summary: "The workshop is online now, so I changed the plan.",
  patch: {
    goal: "Run an online data storytelling workshop for 30 people in March.",
    removeDecisions: ["It takes one day", FOOD_DECISION],
    addDecisions: ["It happens online"],
    removeQuestions: ["Which venue?", FOOD_QUESTION],
    addQuestions: ["Which video call tool?", "One full day or two half-days?"],
    setAssumptions: { "asm-in-person": { status: "rejected" } },
    addAssumptions: [{ id: "asm-online", text: "Everyone can join a video call", status: "assumed" }],
  },
  stop: {
    "workshop-venues": "An online workshop doesn't need a room.",
    "workshop-travel": "Nobody needs to travel.",
    "workshop-lunch": "Everyone will be at home.",
  },
  revise: {
    "workshop-agenda": "Changing it to suit video calls.",
    "workshop-invite": "Adding a call link instead of an address.",
  },
  keep: { "workshop-group": "The group is still the same." },
  stale: { [venueFinding.id]: "The workshop moved online, so it doesn't need a room." },
  finds: {
    "workshop-agenda": makeFinding(
      "workshop-agenda",
      DAY,
      "online-workshop-study",
      "Two half-days work better online than one full day.",
      "Attention dropped sharply after the third hour on a call.",
      ["asm-online"],
    ),
  },
  then: [
    surfaced(
      "find-online-workshop-study",
      "asm-online",
      "You still have to choose between one full day and two half-days.",
    ),
    started(toolsTask.id, toolsTask),
    progress(toolsTask.id, "2 of 4 tools compared"),
    completed(toolsTask.id),
  ],
};

export const workshop: Sample = {
  id: "workshop",
  title: "Data storytelling workshop",
  day: DAY,
  chat: [
    [
      "user",
      "I'm running a one-day data storytelling workshop for 30 people in March. Can you help me plan it?",
    ],
    [
      "atom",
      "Yes. I'm assuming everyone can meet in person. I've split the work into six tasks. Have a look and change anything you like. I'll start when you approve it.",
    ],
  ],
  understanding: {
    conversation_id: "workshop",
    goal: "Run a one-day data storytelling workshop for 30 people in March.",
    decisions: ["It's for 30 people", "It takes one day", "It happens in March"],
    open_questions: ["Which venue?", FOOD_QUESTION],
    assumptions: [
      { id: "asm-in-person", text: "Everyone can meet in person", status: "assumed" },
      { id: "asm-beginner", text: "Most people are new to the topic", status: "assumed" },
    ],
    version: 1,
  },
  tasks: [],
  history: [
    {
      afterMs: 0,
      type: "plan.updated",
      payload: {
        plan: {
          id: PLAN,
          conversation_id: "workshop",
          understanding_version: 1,
          status: "proposed",
        },
        tasks,
      },
    },
  ],
  live: [],
  afterApproval: [
    started("workshop-group"),
    started("workshop-venues"),
    progress("workshop-venues", "2 of 6 venues checked"),
    found(groupFinding),
    completed("workshop-group"),
    started("workshop-lunch"),
    found(venueFinding),
    surfaced(
      venueFinding.id,
      "asm-in-person",
      "Rooms in March go quickly, and the other tasks need to know where you'll meet.",
    ),
    asked("workshop-lunch", "Does anyone have food allergies or a special diet?"),
    started("workshop-agenda"),
    progress("workshop-venues", "5 of 6 venues checked"),
    progress("workshop-agenda", "Morning session written"),
    completed("workshop-venues"),
    started("workshop-travel"),
    failed("workshop-travel", "The train price website didn't answer after three tries."),
    progress("workshop-agenda", "Afternoon session written"),
    completed("workshop-agenda"),
    started("workshop-invite"),
    completed("workshop-invite"),
  ],
  afterAnswer: {
    "workshop-lunch": [
      understand("Plan updated: you answered the food question.", {
        addDecisions: [FOOD_DECISION],
        removeQuestions: [FOOD_QUESTION],
      }),
      progress("workshop-lunch", "Planning lunch with your answer", "running"),
      completed("workshop-lunch"),
    ],
  },
  changeWords: /\b(online|remote|remotely|virtual|zoom)\b/i,
  change: () => goOnline,
  tryThis: "Let's make it online",
  reply: "Thanks, I've noted that for the workshop.",
};
