/**
 * FAKE example conversations. The people, sources, quotes and prices are all
 * made up. Each one shows a different stage of ATOM's work:
 * - workshop: a plan that waits for approval, then the main demo (`workshop.ts`)
 * - japan: still working, and asks a question after a while
 * - laptop: waiting for an answer
 * - bakery: still working, after one task failed
 * - exams: finished
 * - flat: finished, after the plan changed halfway
 */
import type { Finding, Task, Understanding } from "@atom/contracts";
import {
  asked,
  completed,
  failed,
  found,
  makeFinding as finding,
  makeTask,
  progress,
  started,
  surfaced,
  understand,
  type Patch,
  type Step,
} from "./steps";
import { workshop } from "./workshop";

/** What a new direction does to the work. Reasons are by task or finding id. */
export type Change = {
  summary: string;
  patch: Patch;
  stop: Record<string, string>;
  revise: Record<string, string>;
  /** Anything not mentioned is kept as well. This only gives a better reason. */
  keep?: Record<string, string>;
  stale: Record<string, string>;
  /** What revised tasks find this time, by task id. */
  finds?: Record<string, Finding>;
  /** Plays after all that. */
  then?: Step[];
};

export type Sample = {
  id: string;
  title: string;
  /** The day it started, such as "2026-12-09". */
  day: string;
  chat: ["user" | "atom", string][];
  understanding: Understanding;
  tasks: Task[];
  /** Had already happened when the conversation opens. */
  history: Step[];
  /** Plays once the conversation is open. */
  live: Step[];
  /** Plays once the user has approved the proposed plan. */
  afterApproval?: Step[];
  /** Plays once the user has answered a task's question, by task id. */
  afterAnswer: Record<string, Step[]>;
  /** Words that also count as a new direction here, besides "actually" and such. */
  changeWords?: RegExp;
  change?: (text: string) => Change;
  /** A message for the demo controls to suggest. */
  tryThis?: string;
  /** ATOM's reply to any other message. */
  reply: string;
};

const task = (
  id: string,
  title: string,
  instructions: string,
  more?: Parameters<typeof makeTask>[4],
) => makeTask(id, `plan-${id.split("-")[0]}`, title, instructions, more);

/** Moves the budget question from "Still to decide" to "Decided". */
const budgetDecided = (question: string): Step =>
  understand("Plan updated: you told me your budget.", {
    addDecisions: ["It fits the budget you told me"],
    removeQuestions: [question],
  });

const japanBudget = "How much do you want to spend on a room each night?";

const japanUnderstanding: Understanding = {
  conversation_id: "japan",
  goal: "Plan a ten-day first trip to Japan for two people in April.",
  decisions: ["Two people are going", "It's ten days in April", "Three places to stay at most"],
  open_questions: [japanBudget, "Which city should come first?"],
  assumptions: [
    { id: "asm-japan-mix", text: "You want cities and quiet places", status: "confirmed" },
    { id: "asm-japan-train", text: "You're happy to travel by train", status: "assumed" },
  ],
  version: 1,
};

function changeJapan(text: string): Change {
  // "make it 3 days, not 5" means 3: the first number counts.
  const days = Number(/\b(\d+)\s*-?\s*days?\b/i.exec(text)?.[1]) || null;
  const isShorter = days !== null && days < 10;
  return {
    summary: days
      ? `The trip is ${days} ${days === 1 ? "day" : "days"} now, so I changed the plan.`
      : "I changed the plan to fit what you just told me.",
    patch: days
      ? {
          goal: `Plan a ${days}-day first trip to Japan for two people in April.`,
          removeDecisions: ["It's ten days in April", "Three places to stay at most"],
          addDecisions: [`It's ${days} ${days === 1 ? "day" : "days"} in April`],
        }
      : { addDecisions: [`You said: ${text}`] },
    stop: { "japan-train": "Which ticket is best depends on the new route." },
    revise: {
      "japan-route": "Looking for a route that fits the new plan.",
      "japan-plan": "Writing it again for the new route.",
    },
    keep: { "japan-stay": "You still need rooms for two near a station." },
    stale: {
      "find-first-trip-routes": days
        ? `It was about ten days, and the trip is ${days} now.`
        : "It was about the old plan.",
      "find-rail-pass-guide": "It was about the old route.",
    },
    finds: isShorter
      ? {
          "japan-route": finding(
            "japan-route",
            "2026-12-09",
            "short-trip-routes",
            "On a short trip, Tokyo and one day trip are enough.",
            "Every hotel change costs you half a day.",
          ),
        }
      : undefined,
  };
}

const japan: Sample = {
  id: "japan",
  title: "Ten days in Japan",
  day: "2026-12-09",
  chat: [
    ["user", "My sister and I want to spend ten days in Japan in April. We've never been."],
    [
      "atom",
      "Lovely! I'm assuming you'd like a mix of cities and quiet places. I'll compare routes, places to stay and train tickets, then draft a day-by-day plan.",
    ],
    ["user", "Yes, and we don't want to change hotels every night."],
    ["atom", "Got it. I'll keep it to three places to stay at most."],
  ],
  understanding: japanUnderstanding,
  tasks: [
    task("japan-route", "Compare routes", "Find routes with no more than three stops.", { assumption_ids: ["asm-japan-mix"] }),
    task("japan-stay", "Find places to stay", "Look for rooms for two, close to a station."),
    task("japan-train", "Check train tickets", "Compare a rail pass with single tickets.", { assumption_ids: ["asm-japan-train"], depends_on: ["japan-route"] }),
    task("japan-plan", "Draft the daily plan", "Write a relaxed plan for every day.", { agent_kind: "writing", depends_on: ["japan-route", "japan-stay"] }),
  ],
  history: [
    started("japan-route"),
    found(
      finding(
        "japan-route",
        "2026-12-09",
        "first-trip-routes",
        "Tokyo, Kanazawa and Kyoto fit well into ten days.",
        "Three bases leave time to slow down.",
        ["asm-japan-mix"],
      ),
    ),
    completed("japan-route"),
    started("japan-train"),
  ],
  live: [
    progress("japan-train", "2 of 3 ticket types compared"),
    started("japan-stay"),
    found(
      finding(
        "japan-train",
        "2026-12-09",
        "rail-pass-guide",
        "Single tickets cost less than a rail pass for this route.",
        "A pass only pays off with several long trips a week.",
        ["asm-japan-train"],
      ),
    ),
    surfaced(
      "find-rail-pass-guide",
      "asm-japan-train",
      "You'll buy the tickets first, so this is the moment to decide.",
    ),
    completed("japan-train"),
    asked("japan-stay", japanBudget),
  ],
  afterAnswer: {
    "japan-stay": [
      budgetDecided(japanBudget),
      progress("japan-stay", "Looking for rooms that match your answer", "running"),
      found(
        finding(
          "japan-stay",
          "2026-12-09",
          "april-rooms",
          "Rooms near Kanazawa station fill up early in April.",
          "Book cherry blossom dates at least three months ahead.",
        ),
      ),
      completed("japan-stay"),
      started("japan-plan"),
      progress("japan-plan", "6 of 10 days planned"),
      completed("japan-plan"),
    ],
  },
  changeWords: /\b\d+\s*-?\s*days?\b/i,
  change: changeJapan,
  tryThis: "Actually, make it 5 days, not 10",
  reply: "Thanks, I've noted that for your trip. I'll use it while I plan the rest.",
};

const laptopBudget = "What's the most you want to spend?";

const laptopUnderstanding: Understanding = {
  conversation_id: "laptop",
  goal: "Choose a light laptop for essays and some coding.",
  decisions: ["It weighs less than 1.5 kg", "Battery life matters most"],
  open_questions: [laptopBudget],
  assumptions: [
    { id: "asm-laptop-games", text: "You don't need it for big games", status: "assumed" },
    { id: "asm-laptop-new", text: "You want a new one, not a used one", status: "assumed" },
  ],
  version: 1,
};

const laptop: Sample = {
  id: "laptop",
  title: "Laptop for college",
  day: "2026-12-08",
  chat: [
    ["user", "I need a laptop for college. I'll mostly write essays and do a bit of coding."],
    [
      "atom",
      "Sure. For that, battery life and a good keyboard matter more than a fast graphics card. I'll compare a few and check what students say about them.",
    ],
    ["user", "It should be light too. I'll carry it all day."],
    ["atom", "Good point. I'll only look at ones under 1.5 kg."],
  ],
  understanding: laptopUnderstanding,
  tasks: [
    task("laptop-needs", "List what matters", "Turn your needs into a checklist.", { agent_kind: "planning" }),
    task("laptop-reviews", "Read student reviews", "Find what students like and dislike."),
    task("laptop-compare", "Compare three laptops", "Compare weight, battery and price.", { assumption_ids: ["asm-laptop-games", "asm-laptop-new"], depends_on: ["laptop-needs", "laptop-reviews"] }),
  ],
  history: [
    started("laptop-needs"),
    completed("laptop-needs"),
    started("laptop-reviews"),
    found(
      finding(
        "laptop-reviews",
        "2026-12-08",
        "student-laptop-survey",
        "Students regret a short battery life more than a slow laptop.",
        "Most complaints were about hunting for a socket.",
      ),
    ),
    found(
      finding(
        "laptop-reviews",
        "2026-12-08",
        "memory-test",
        "16 GB of memory is enough for essays and beginner coding.",
        "We saw no difference above 16 GB in everyday work.",
      ),
    ),
    completed("laptop-reviews"),
    started("laptop-compare"),
    asked("laptop-compare", laptopBudget),
  ],
  live: [],
  afterAnswer: {
    "laptop-compare": [
      budgetDecided(laptopBudget),
      progress("laptop-compare", "1 of 3 laptops checked", "running"),
      progress("laptop-compare", "3 of 3 laptops checked"),
      found(
        finding(
          "laptop-compare",
          "2026-12-08",
          "light-laptop-test",
          "The lightest of the three also lasts the longest: 14 hours.",
          "It ran for 14 hours and 10 minutes in our writing test.",
          ["asm-laptop-new"],
        ),
      ),
      surfaced(
        "find-light-laptop-test",
        "asm-laptop-new",
        "It matches what you said matters most, so you may be ready to choose.",
      ),
      completed("laptop-compare"),
    ],
  },
  reply: "Thanks, I've noted that. I'll use it to choose your laptop.",
};

const bakery: Sample = {
  id: "bakery",
  title: "Website for a bakery",
  day: "2026-12-06",
  chat: [
    ["user", "My aunt runs a small bakery and wants a simple website. Where do we start?"],
    [
      "atom",
      "Let's start with what her customers need: opening hours, the menu and how to order. I'll look at other bakery websites, compare website builders and draft the text.",
    ],
    ["user", "She wants people to order cakes online, but pay in the shop."],
    ["atom", "That keeps it simple. An order form is enough, so she won't need online payments."],
  ],
  understanding: {
    conversation_id: "bakery",
    goal: "Make a simple bakery website where people can order cakes.",
    decisions: ["People order online", "People pay in the shop"],
    open_questions: ["Who will update the menu?", "Are there good photos of the cakes?"],
    assumptions: [
      { id: "asm-bakery-phone", text: "Most visitors use a phone", status: "confirmed" },
      { id: "asm-bakery-code", text: "Your aunt doesn't want to write code", status: "assumed" },
    ],
    version: 1,
  },
  tasks: [
    task("bakery-examples", "Study other bakery websites", "Note what the best ones share."),
    task("bakery-builders", "Compare website builders", "Find ones with a free order form.", { assumption_ids: ["asm-bakery-code"] }),
    task("bakery-name", "Check the web address", "See if the bakery's name is still free."),
    task("bakery-text", "Draft the text", "Write the home page, menu and order page.", { agent_kind: "writing", assumption_ids: ["asm-bakery-phone"], depends_on: ["bakery-examples"] }),
  ],
  history: [
    started("bakery-examples"),
    found(
      finding(
        "bakery-examples",
        "2026-12-06",
        "small-shop-websites",
        "Opening hours are what visitors look for first.",
        "Seven in ten visitors checked the hours before anything else.",
      ),
    ),
    completed("bakery-examples"),
    started("bakery-name"),
    failed("bakery-name", "The web address checker didn't answer after three tries."),
    started("bakery-builders"),
  ],
  live: [
    progress("bakery-builders", "2 of 5 builders compared"),
    started("bakery-text"),
    progress("bakery-text", "Home page written"),
    progress("bakery-builders", "5 of 5 builders compared"),
    found(
      finding(
        "bakery-builders",
        "2026-12-06",
        "website-builder-test",
        "Two of the five builders include a free order form.",
        "Forms are part of the free plan, up to 50 orders a month.",
        ["asm-bakery-code"],
      ),
    ),
    surfaced(
      "find-website-builder-test",
      "asm-bakery-code",
      "The website can't be built until you choose a builder.",
    ),
    completed("bakery-builders"),
    progress("bakery-text", "Menu and order page written"),
    completed("bakery-text"),
  ],
  afterAnswer: {},
  reply: "Okay, I've noted that for the bakery website.",
};

const exams: Sample = {
  id: "exams",
  title: "Study plan for exams",
  day: "2026-12-04",
  chat: [
    ["user", "I have maths, physics and chemistry exams in five weeks. Help me plan my studying."],
    [
      "atom",
      "Five weeks is enough time. I'll find out which study methods work best, then spread the subjects over your week.",
    ],
    ["user", "Physics is my weakest. I can study two hours a day, but not on Sundays."],
    [
      "atom",
      "Your plan is ready. Physics gets three days a week, maths two and chemistry one. Sundays are free, and the last week is only for practice exams.",
    ],
  ],
  understanding: {
    conversation_id: "exams",
    goal: "Be ready for maths, physics and chemistry exams in five weeks.",
    decisions: [
      "Two hours a day",
      "Sundays are free",
      "Physics gets the most time",
      "The last week is for practice exams",
    ],
    open_questions: [],
    assumptions: [
      { id: "asm-exams-papers", text: "You can get old exam papers", status: "confirmed" },
    ],
    version: 1,
  },
  tasks: [
    task("exams-methods", "Find what works", "Look for study methods with good evidence."),
    task("exams-topics", "List the topics", "Sort the topics by how hard they are.", { agent_kind: "planning", assumption_ids: ["asm-exams-papers"] }),
    task("exams-plan", "Make the weekly plan", "Spread the topics over five weeks.", { agent_kind: "planning", depends_on: ["exams-methods", "exams-topics"] }),
  ],
  history: [
    started("exams-methods"),
    found(
      finding(
        "exams-methods",
        "2026-12-04",
        "self-testing-study",
        "Testing yourself works better than reading notes again.",
        "Students who tested themselves remembered far more a week later.",
      ),
    ),
    found(
      finding(
        "exams-methods",
        "2026-12-04",
        "spaced-study",
        "Short sessions over many days beat one long session.",
        "Spreading the same hours over a week raised the scores.",
      ),
    ),
    completed("exams-methods"),
    started("exams-topics"),
    completed("exams-topics"),
    started("exams-plan"),
    completed("exams-plan"),
  ],
  live: [],
  afterAnswer: {},
  reply:
    "The study plan is finished, but I can still change it. Which day or subject should be different?",
};

const flatsNearOffice = finding(
  "flat-areas",
  "2026-12-01",
  "rent-by-tram-stop",
  "Flats near the office cost about a third more.",
  "Rents fall quickly after the fourth tram stop.",
);

const flat: Sample = {
  id: "flat",
  title: "Moving to a new flat",
  day: "2026-12-01",
  chat: [
    ["user", "I'm moving for a new job in January and need a flat close to the office."],
    ["atom", "Congratulations! I'll compare areas near the office and plan the move."],
    ["user", "Change of plan: I can work from home, so it doesn't need to be close anymore."],
    [
      "atom",
      "That gives you more choice. I stopped checking travel times and looked at quieter, cheaper areas instead. The moving checklist is ready too.",
    ],
  ],
  understanding: {
    conversation_id: "flat",
    goal: "Find a quiet flat with room for a desk, and move in January.",
    decisions: ["You move in January", "You work from home", "The flat needs room for a desk"],
    open_questions: ["Do you want to bring your own furniture?"],
    assumptions: [
      { id: "asm-flat-office", text: "You need to live near the office", status: "rejected" },
      { id: "asm-flat-internet", text: "You need fast internet", status: "confirmed" },
    ],
    version: 2,
  },
  tasks: [
    task("flat-areas", "Compare areas", "Compare rent, noise and internet speed.", { assumption_ids: ["asm-flat-internet"] }),
    task("flat-travel", "Check travel times", "Measure the trip to the office from each area.", { assumption_ids: ["asm-flat-office"] }),
    task("flat-checklist", "Write a moving checklist", "List what to do in four weeks.", { agent_kind: "writing" }),
  ],
  history: [
    started("flat-areas"),
    found(flatsNearOffice),
    started("flat-travel"),
    progress("flat-travel", "Stopped because you work from home now.", "cancelled"),
    found(flatsNearOffice, "You work from home now, so it doesn't need to be close."),
    progress("flat-areas", "Looking at quieter areas now"),
    found(
      finding(
        "flat-areas",
        "2026-12-01",
        "internet-by-area",
        "The north side is quiet and has fast internet.",
        "Fibre reaches nine out of ten homes north of the river.",
        ["asm-flat-internet"],
      ),
    ),
    completed("flat-areas"),
    started("flat-checklist"),
    completed("flat-checklist"),
  ],
  live: [],
  afterAnswer: {},
  reply:
    "The work for your move is finished, but I can pick it up again. What would you like to change?",
};

/** Newest first. */
export const samples: Sample[] = [workshop, japan, laptop, bakery, exams, flat];
