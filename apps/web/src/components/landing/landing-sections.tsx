"use client";

import { useRef, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import Link from "next/link";
import { Check, ChevronDown, Pencil, Square, Quote, ExternalLink, Sparkles, Eye, Route, ShieldCheck, History, Hand, MessagesSquare, Share2, MessageCircleHeart } from "lucide-react";
import { Logo } from "@/components/atom/logo";
import { useArrivalSteps, usePinnedStep, useScrollScenes, words } from "@/lib/motion/use-scroll-scenes";
import { ScreenGallery } from "./screen-gallery";
import b from "./buttons.module.css";
import s from "./sections.module.css";

const v = (vars: Record<string, string | number>) => vars as CSSProperties;

/**
 * Everything below the first screen. Some parts move with the scroll, like the
 * words that light up one by one. Others play by themselves once they are in
 * view, like the constellation and the keep, revise or stop board. The example conversations are made up, and say so.
 */
export function LandingSections() {
  const root = useRef<HTMLDivElement>(null);
  useScrollScenes(root);

  return (
    <div ref={root} className={s.sections}>
      <AboutSection />
      <HowItWorks />
      <DirectionSection />
      <KeepReviseStop />
      <EvidenceSection />
      <TrustGrid />
      <InsideTheApp />
      <Faqs />
      <FinalCall />
      <Footer />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* What ATOM is: the paragraph lights up word by word as you scroll.   */

const aboutText =
  "You talk to ATOM the way you would to a friend who's good at getting things done. You just keep talking. ATOM does the rest.";

const aboutFlow = [
  {
    icon: MessageCircleHeart,
    title: "You talk",
    text: "One conversation, in your own words. No forms, no settings, no managing anyone.",
  },
  {
    icon: Share2,
    title: "ATOM splits the work",
    text: "Your goal becomes a plan of tasks, and each task goes to its own background agent.",
  },
  {
    icon: MessagesSquare,
    title: "You keep the thread",
    text: "Agents work out of sight while you carry on. Findings come back as they're useful.",
  },
];

function AboutSection() {
  const list = words(aboutText);
  return (
    <section id="about" className={`${s.section} ${s.first}`}>
      <div className={s.row}>
        <div data-reveal className={s.reveal}>
          <p className={s.label}>What ATOM is</p>
          <h2>
            One companion. A <em>team</em> behind it.
          </h2>
          <p data-scene="through" className={s.statement} style={v({ "--n": list.length })}>
            {list.map((word, i) => (
              <span key={i} style={v({ "--i": i })}>
                {word}{" "}
              </span>
            ))}
          </p>
        </div>
        <div data-scene="through" className={s["orbit-wrap"]}>
          <OrbitPicture />
        </div>
      </div>
      <ol className={s.flow}>
        {aboutFlow.map(({ icon: Icon, title, text }, i) => (
          <li key={title} data-reveal className={`${s["flow-card"]} ${s.reveal} ${s.lift} glass-panel`} style={v({ "--i": i })}>
            <span className={s["flow-step"]}>{String(i + 1).padStart(2, "0")}</span>
            <span className={s["flow-icon"]}>
              <Icon aria-hidden="true" />
            </span>
            <h3>{title}</h3>
            <p>{text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

const agents = [
  { r: 70, size: 7, duration: 14, start: 0 },
  { r: 115, size: 9, duration: 22, start: 120 },
  { r: 115, size: 6, duration: 22, start: 300 },
  { r: 160, size: 8, duration: 34, start: 60 },
  { r: 160, size: 5, duration: 34, start: 220 },
];

/**
 * One core (ATOM) with agents that join it one after another as you scroll.
 * The moving parts are plain elements, not SVG: the graphics card can turn those
 * without redrawing the picture. Sizes are out of 400, the picture's own width.
 */
function OrbitPicture() {
  return (
    <div className={s.orbit} role="img" aria-label="ATOM in the middle with agents circling it">
      <span className={s["orbit-glow"]} />
      <svg viewBox="0 0 400 400" aria-hidden="true">
        {[70, 115, 160].map((r, i) => (
          <circle
            key={r}
            cx="200"
            cy="200"
            r={r}
            pathLength={1}
            fill="none"
            stroke="rgba(255,255,255,0.18)"
            className={s["orbit-ring"]}
            style={v({ "--k": i })}
          />
        ))}
        <circle cx="200" cy="200" r="30" fill="#050505" stroke="#e8e8e8" strokeWidth="2" />
      </svg>
      {agents.map((agent, i) => (
        <span key={i} className={s["orbit-arm"]} style={{ rotate: `${agent.start}deg` }}>
          <span className={s.spin} style={{ animationDuration: `${agent.duration}s` }}>
            <span
              className={s.agent}
              style={v({ "--k": i, left: `${(200 + agent.r) / 4}%`, width: `${agent.size / 2}%` })}
            />
          </span>
        </span>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* How it works: a pinned stage, four steps, a tab bar that fills.     */

const steps = [
  { title: "Tell ATOM your goal", text: "Say what you want in your own words, as you would to a person." },
  { title: "Approve the plan", text: "ATOM shows the tasks it would do. Change any of them. Nothing starts until you say yes." },
  { title: "Keep chatting", text: "Agents work in the background while you carry on the conversation." },
  { title: "Findings arrive", text: "Results show up at the moment they're useful, each with its sources." },
];

function HowItWorks() {
  const scene = useRef<HTMLDivElement>(null);
  const { step, goTo } = usePinnedStep(scene, steps.length);

  return (
    <section id="how-it-works" className={s.section}>
      <div data-reveal className={s.reveal}>
        <p className={s.label}>How it works</p>
        <h2>
          From a goal to answers, <em>in four steps</em>.
        </h2>
      </div>
      <div ref={scene} data-scene="pin" className={s.pin} style={v({ "--steps": steps.length })}>
        <div className={s.sticky}>
          <div className={s.stage}>
            <div className={s["stage-copy"]}>
              {steps.map((item, i) => (
                <div key={item.title} className={s["stage-text"]} data-active={step === i || undefined} aria-hidden={step !== i}>
                  <span className={s["step-number"]}>{String(i + 1).padStart(2, "0")}</span>
                  <h3>{item.title}</h3>
                  <p>{item.text}</p>
                </div>
              ))}
            </div>
            <div className={`${s.window} glass-panel`}>
              <div className={s.bar} aria-hidden="true">
                <span />
                <span />
                <span />
                <em>Example</em>
              </div>
              <div className={s["window-body"]}>
                <StepGoal active={step === 0} />
                <StepPlan active={step === 1} />
                <StepWork active={step === 2} />
                <StepFinding active={step === 3} />
              </div>
            </div>
          </div>
          <div className={s.tabs} role="tablist" aria-label="Steps">
            {steps.map((item, i) => (
              <button
                key={item.title}
                type="button"
                role="tab"
                aria-selected={step === i}
                className={s.tab}
                style={v({ "--k": i })}
                onClick={() => goTo(i)}
              >
                <span className={s["tab-fill"]} aria-hidden="true" />
                <span className={s["tab-label"]}>{item.title}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function Panel({ active, k, children }: { active: boolean; k: number; children: ReactNode }) {
  return (
    <div className={s.panel} data-active={active || undefined} aria-hidden={!active} style={v({ "--k": k })}>
      {children}
    </div>
  );
}

function StepGoal({ active }: { active: boolean }) {
  const ask = words("My sister and I want ten days in Japan in April. We've never been, and we don't want to change hotels every night.");
  return (
    <Panel active={active} k={0}>
      <p className={s.who}>You</p>
      <p className={`${s.bubble} ${s.mine} ${s.typed}`} style={v({ "--n": ask.length })}>
        {ask.map((w, i) => (
          <span key={i} style={v({ "--i": i })}>
            {w}{" "}
          </span>
        ))}
      </p>
      <p className={`${s.who} ${s.late}`}>ATOM</p>
      <p className={`${s.bubble} ${s.late}`}>
        Lovely. I&apos;ll compare routes, places to stay and train tickets, then draft a day-by-day plan.
        Three places to stay at most.
      </p>
    </Panel>
  );
}

const planTasks = [
  ["Compare routes", "Find routes with no more than three stops."],
  ["Find places to stay", "Look for rooms for two, close to a station."],
  ["Check train tickets", "Compare a rail pass with single tickets."],
  ["Draft the daily plan", "Write a relaxed plan for every day."],
];

function StepPlan({ active }: { active: boolean }) {
  return (
    <Panel active={active} k={1}>
      <div className={s.card}>
        <p className={s["card-title"]}>Is this plan okay?</p>
        <p className={s["card-sub"]}>Nothing starts until you approve it.</p>
        <ol className={s["plan-list"]}>
          {planTasks.map(([title, text], i) => (
            <li key={title} style={v({ "--i": i })}>
              <span>{i + 1}</span>
              <div>
                <b>{title}</b>
                <small>{text}</small>
              </div>
            </li>
          ))}
        </ol>
        <div className={s["card-actions"]}>
          <span className={s["fake-approve"]}>
            <Check aria-hidden="true" /> Approve
          </span>
          <span className={s["fake-btn"]}>Edit</span>
        </div>
      </div>
    </Panel>
  );
}

function StepWork({ active }: { active: boolean }) {
  const rows = [
    { title: "Compare routes", note: "Done", done: true },
    { title: "Find places to stay", note: "Looking at 14 places" },
    { title: "Check train tickets", note: "2 of 3 ticket types compared" },
    { title: "Draft the daily plan", note: "Waits for routes and rooms", waiting: true },
  ];
  return (
    <Panel active={active} k={2}>
      <ul className={s.tasks}>
        {rows.map((row, i) => (
          <li key={row.title} style={v({ "--i": i })} data-done={row.done || undefined} data-waiting={row.waiting || undefined}>
            <span className={s.dot} aria-hidden="true" />
            <div>
              <b>{row.title}</b>
              <small>{row.note}</small>
              <span className={s.meter} aria-hidden="true">
                <span />
              </span>
            </div>
          </li>
        ))}
      </ul>
      <p className={`${s.bubble} ${s.mine} ${s.late}`}>Could we fit in one quiet place?</p>
      <p className={`${s.bubble} ${s.late2}`}>Kanazawa is calm and on the way. I&apos;ll keep it in mind.</p>
    </Panel>
  );
}

function StepFinding({ active }: { active: boolean }) {
  return (
    <Panel active={active} k={3}>
      <div className={`${s.card} ${s.finding}`}>
        <p className={s["finding-tag"]}>
          <Sparkles aria-hidden="true" /> A finding for this moment
        </p>
        <p className={s["finding-text"]}>Rooms near Kanazawa station fill up early in April.</p>
        <blockquote className={s.quote}>
          <span className={s.mark}>Book cherry blossom dates at least three months ahead.</span>
        </blockquote>
        <p className={s.source}>
          <ExternalLink aria-hidden="true" /> example-travel-guide.com · checked 9 Dec
        </p>
        <div className={s["card-actions"]}>
          <span className={s["fake-approve"]}>Use it</span>
          <span className={s["fake-btn"]}>Dismiss</span>
        </div>
      </div>
    </Panel>
  );
}

/* ------------------------------------------------------------------ */
/* Change direction: a constellation that draws itself in view.        */

/** The piece of sky the figure is drawn on. */
const SKY = { w: 640, h: 500 };

/**
 * A figure close to the Big Dipper that also reads as a route: from your goal
 * around the bowl to the turn, then on along the handle in the new direction.
 * The first plan is the faint, dotted branch that isn't followed any more.
 * [x, y, size in pixels, when it lights up in seconds]
 */
type Star = readonly [x: number, y: number, size: number, at: number];

const stars = {
  rim: [74, 268, 34, 0.1],
  base: [112, 392, 26, 0.35],
  floor: [262, 402, 22, 0.55],
  hub: [270, 284, 38, 0.75],
  // The first plan
  old1: [376, 336, 16, 1],
  old2: [448, 420, 14, 1.2],
  old3: [566, 404, 18, 1.4],
  // The new direction
  new1: [368, 230, 28, 2.3],
  new2: [464, 192, 34, 2.6],
  new3: [572, 96, 44, 2.95],
} satisfies Record<string, Star>;

/** Faint neighbours that belong to no figure, as in a real sky. */
const neighbours: Star[] = [
  [477, 177, 11, 2.7],
  [168, 168, 12, 0.5],
  [214, 96, 9, 0.9],
  [186, 330, 9, 0.7],
  [330, 62, 13, 1.1],
  [520, 262, 12, 1.3],
  [604, 236, 9, 1],
  [34, 148, 10, 0.4],
  [334, 462, 10, 0.8],
  [420, 290, 8, 1.2],
  [24, 446, 12, 0.6],
];

type Line = { from: Star; to: Star; at: number; kind: "route" | "side" | "old" };

const lines: Line[] = [
  { from: stars.rim, to: stars.base, at: 0.25, kind: "route" },
  { from: stars.base, to: stars.floor, at: 0.55, kind: "route" },
  { from: stars.floor, to: stars.hub, at: 0.9, kind: "route" },
  // Closes the bowl, quietly, so it stays a constellation
  { from: stars.rim, to: stars.hub, at: 0.9, kind: "side" },
  { from: stars.hub, to: stars.old1, at: 1.15, kind: "old" },
  { from: stars.old1, to: stars.old2, at: 1.35, kind: "old" },
  { from: stars.old2, to: stars.old3, at: 1.55, kind: "old" },
  { from: stars.hub, to: stars.new1, at: 2.2, kind: "route" },
  { from: stars.new1, to: stars.new2, at: 2.5, kind: "route" },
  { from: stars.new2, to: stars.new3, at: 2.8, kind: "route" },
];

/**
 * Where a line sits. It is a plain, turned element like the stars, not SVG, and
 * stops a little before each star, the way star maps draw them.
 */
function between([x1, y1, s1]: Star, [x2, y2, s2]: Star) {
  const length = Math.hypot(x2 - x1, y2 - y1);
  const start = s1 * 0.16 + 4;
  const gaps = start + s2 * 0.16 + 4;
  return {
    ...place(x1 + ((x2 - x1) * start) / length, y1 + ((y2 - y1) * start) / length),
    "--l": (length - gaps) / SKY.w,
    rotate: `${((Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI).toFixed(2)}deg`,
  };
}

const place = (x: number, y: number) => ({ left: `${(x / SKY.w) * 100}%`, top: `${(y / SKY.h) * 100}%` });

function Constellation() {
  return (
    <div
      data-play
      className={s.sky}
      role="img"
      aria-label="A constellation that works like a route: from your goal to the moment you say actually, then on in a new direction. The first plan fades."
    >
      <div className={s["sky-sway"]}>
        {lines.map(({ from, to, at, kind }, i) => (
          <span key={i} className={s.line} data-kind={kind} style={v({ ...between(from, to), "--at": `${at}s` })} />
        ))}
        {[...Object.values(stars), ...neighbours].map(([x, y, size, at]) => (
          <span
            key={`${x}-${y}`}
            className={s.star}
            style={v({ ...place(x, y), "--d": size / SKY.w, "--at": `${at}s`, "--x": x })}
          >
            <span />
          </span>
        ))}
        <span className={s["sky-note"]} style={v({ ...place(206, 236), "--at": "1.9s" })}>
          actually&hellip;
        </span>
        <span className={s["sky-note"]} data-quiet style={v({ ...place(20, 226), "--at": "0.3s" })}>
          your goal
        </span>
        <span className={s["sky-note"]} data-quiet style={v({ ...place(500, 424), "--at": "1.7s" })}>
          the first plan
        </span>
      </div>
    </div>
  );
}

function DirectionSection() {
  return (
    <section id="features" className={s.section}>
      <div className={`${s.row} ${s["sky-row"]}`}>
        <div data-play className={s["pen-head"]}>
          <p className={s.label}>Change direction anytime</p>
          <h2 className={s["pen-title"]}>
            <span className={s["pen-word"]}>
              <svg className={s.scribble} viewBox="0 0 600 160" preserveAspectRatio="none" aria-hidden="true">
                <path
                  pathLength={1}
                  d="M18 104 C 120 40, 260 30, 380 52 S 560 70, 586 40 M40 128 C 180 80, 330 70, 470 88 S 560 112, 580 96"
                />
              </svg>
              Say &ldquo;actually&hellip;&rdquo;
            </span>{" "}
            and the work <em>follows</em>.
          </h2>
          <p className={s.text}>
            Plans change. Tell ATOM &ldquo;actually, focus on this&rdquo; and the work that&apos;s already
            running adapts to it. Nothing starts over from scratch.
          </p>
        </div>
        <Constellation />
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Keep, revise, stop: a real change, loaded in one go on arrival.    */

const board = [
  {
    title: "Find places to stay",
    before: "Look for rooms for two, close to a station.",
    after: "Look for rooms for two, close to a station.",
    action: "keep" as const,
    why: "You still need rooms for two near a station.",
  },
  {
    title: "Compare routes",
    before: "Find routes for ten days, three stops at most.",
    after: "Find a route that fits five days.",
    action: "revise" as const,
    why: "The trip is shorter now.",
  },
  {
    title: "Draft the daily plan",
    before: "Write a relaxed plan for every day.",
    after: "Write it again for the new route.",
    action: "revise" as const,
    why: "It depends on the route.",
  },
  {
    title: "Check train tickets",
    before: "Compare a rail pass with single tickets.",
    after: "Stopped. Kept what it found so far.",
    action: "stop" as const,
    why: "Which ticket is best depends on the new route.",
  },
];

const actionLabel = { keep: "Keep", revise: "Revise", stop: "Stop" };
const actionIcon = { keep: Check, revise: Pencil, stop: Square };

function KeepReviseStop() {
  const scene = useRef<HTMLDivElement>(null);
  const step = useArrivalSteps(scene, 6);
  // 0: running. 1: the message. 2-5: one decision each.
  const said = step >= 1;
  return (
    <section className={s.section} aria-labelledby="krs-title">
      <div ref={scene}>
        <div className={s["krs-stage"]}>
          <div className={s["krs-head"]}>
            <p className={s.label}>Keep, revise or stop</p>
            <h2 id="krs-title">
              It keeps the <em>useful</em> work.
            </h2>
          </div>
          <div className={s.krs}>
            <div className={`${s["krs-chat"]} glass-panel`}>
              <p className={s["krs-title"]}>
                Ten days in Japan <em className={s.example}>Example</em>
              </p>
              <p className={s.bubble} data-on>
                I&apos;m working on four tasks for your trip. Keep chatting while they run.
              </p>
              <p className={`${s.bubble} ${s.mine}`} data-on={said || undefined}>
                Actually, make it 5 days, not 10.
              </p>
              <p className={s.bubble} data-on={step >= 2 || undefined}>
                The trip is 5 days now, so I changed the plan. Here&apos;s what I kept, changed and stopped.
              </p>
              <div className={s["stale-card"]} data-on={step >= 5 || undefined}>
                <span className={s.chip}>Out of date</span>
                <p>Tokyo, Kanazawa and Kyoto fit well into ten days.</p>
                <small>It was about ten days, and the trip is 5 now.</small>
              </div>
            </div>
            <ul className={s.board} aria-live="polite">
              {board.map((row, i) => {
                const decided = step >= i + 2;
                const Icon = actionIcon[row.action];
                return (
                  <li
                    key={row.title}
                    className={`${s["board-row"]} glass-panel`}
                    data-action={decided ? row.action : undefined}
                    data-running={!said || undefined}
                  >
                    <div className={s["board-top"]}>
                      <b>{row.title}</b>
                      <span className={s.stamp}>
                        {decided ? (
                          <>
                            <Icon aria-hidden="true" /> {actionLabel[row.action]}
                          </>
                        ) : said ? (
                          "Deciding…"
                        ) : (
                          "Running"
                        )}
                      </span>
                    </div>
                    <p className={s.swap}>
                      <span data-old>{row.before}</span>
                      <span data-new>{row.after}</span>
                    </p>
                    <small className={s.why}>{decided ? row.why : " "}</small>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Evidence: a light sweeps over the finding, a highlighter marks it.   */

function EvidenceSection() {
  return (
    <section className={s.section}>
      <div className={s.row}>
        <div data-reveal className={s.reveal}>
          <p className={s.label}>Every finding shows its evidence</p>
          <h2>
            Nothing you have to take <em>on faith</em>.
          </h2>
          <p className={s.text}>
            Each finding comes with the words it came from, the page they were on and when they
            were checked. Findings that no longer fit aren&apos;t quietly kept: they&apos;re marked{" "}
            <span className={s.chip}>Out of date</span>.
          </p>
          <p className={s.text}>
            And when you reach a decision, ATOM brings back the finding that matters, right then.
          </p>
        </div>
        <div data-scene="through" className={s.lit}>
          <article className={`${s["evidence-card"]} glass-panel`}>
            <span className={s.sweep} aria-hidden="true" />
            <p className={s["finding-tag"]}>
              <Sparkles aria-hidden="true" /> You&apos;re about to pick dates
            </p>
            <p className={s["evidence-title"]}>Book cherry blossom dates early.</p>
            <blockquote className={s.quote}>
              <Quote aria-hidden="true" className={s["quote-icon"]} />
              <span className={s.mark}>Rooms near Kanazawa station fill up early in April.</span> Book at
              least three months ahead.
            </blockquote>
            <dl className={s.facts}>
              <div>
                <dt>Source</dt>
                <dd>example-travel-guide.com</dd>
              </div>
              <div>
                <dt>Checked</dt>
                <dd>9 Dec 2026</dd>
              </div>
              <div>
                <dt>Holds if</dt>
                <dd>You travel in April</dd>
              </div>
            </dl>
            <p className={s["example-note"]}>Example finding. The source is made up.</p>
          </article>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */

const trust = [
  { icon: Hand, title: "Nothing starts without your yes", text: "ATOM shows the plan first. You can change, remove or add tasks before anything runs." },
  { icon: Eye, title: "See what ATOM understood", text: "Your goal, what's decided, what's still open and what ATOM assumed. Fix any of it in one click." },
  { icon: Route, title: "Work follows your changes", text: "Running tasks are kept, revised or stopped, each with a reason you can read." },
  { icon: ShieldCheck, title: "Findings carry their sources", text: "Every finding shows a quote, where it came from and when it was checked." },
  { icon: History, title: "Pick up where you left off", text: "Each conversation keeps its plan, findings and what ATOM understood." },
  { icon: Sparkles, title: "The right finding at the right time", text: "When you reach a decision, ATOM brings back the saved finding that helps." },
];

/** Moves each tile's light to the pointer, without redrawing anything in React. */
function lightTiles(event: PointerEvent<HTMLUListElement>) {
  const { clientX, clientY } = event;
  const tiles = [...event.currentTarget.children] as HTMLElement[];
  const boxes = tiles.map((tile) => tile.getBoundingClientRect());
  tiles.forEach((tile, i) => {
    tile.style.setProperty("--mx", `${clientX - boxes[i].left}px`);
    tile.style.setProperty("--my", `${clientY - boxes[i].top}px`);
  });
}

function TrustGrid() {
  return (
    <section className={s.section}>
      <div data-reveal className={s.reveal}>
        <p className={s.label}>Built so you stay in charge</p>
        <h2>
          Clear about what it does, <em>every step</em>.
        </h2>
      </div>
      <ul className={s.bento} onPointerMove={lightTiles}>
        {trust.map(({ icon: Icon, title, text }, i) => (
          <li key={title} data-reveal className={`${s.tile} ${s.reveal} ${s.lift} glass-panel`} style={v({ "--i": i })}>
            <span className={s["tile-icon"]}>
              <Icon aria-hidden="true" />
            </span>
            <h3>{title}</h3>
            <p>{text}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Inside the app: rest the cursor on a picture and it opens up.       */

function InsideTheApp() {
  return (
    <section className={s.section}>
      <div data-reveal className={s.reveal}>
        <p className={s.label}>Inside the app</p>
        <h2>
          One screen for the chat <em>and</em> the work.
        </h2>
      </div>
      <ScreenGallery />
    </section>
  );
}

/* ------------------------------------------------------------------ */

const faqs = [
  {
    question: "What is an agent?",
    answer: "A small helper that does one task for you, like comparing prices or reading up on a topic. ATOM gives each task to its own agent and keeps track of all of them.",
  },
  {
    question: "Does anything start without me?",
    answer: "No. ATOM shows you the plan first. Tasks only start after you press Approve, and you can change the plan before that.",
  },
  {
    question: "Can I change my mind in the middle of a task?",
    answer: "Yes. Just say so in the chat. For each running task ATOM decides to keep it, revise it or stop it, and tells you why. Findings that no longer fit are marked out of date.",
  },
  {
    question: "Where do the findings come from?",
    answer: "Each finding shows the words it is based on, the page they came from and when they were checked, so you can look for yourself.",
  },
  {
    question: "What if ATOM gets something wrong about me?",
    answer: "Open the Understood tab. It lists what ATOM thinks you want and what it assumed. Fix anything there and the work updates.",
  },
];

function Faqs() {
  return (
    <section id="faqs" className={s.section}>
      <div data-reveal className={s.reveal}>
        <p className={s.label}>FAQs</p>
        <h2>
          Good <em>questions</em>.
        </h2>
      </div>
      <div className={s.faqs}>
        {faqs.map((faq, i) => (
          <details key={faq.question} data-reveal className={`${s.reveal} ${s.lift} glass-panel`} style={v({ "--i": i })}>
            <summary>
              {faq.question}
              <ChevronDown aria-hidden="true" />
            </summary>
            <p>{faq.answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

function FinalCall() {
  return (
    <section data-scene="through" className={`${s.section} ${s.final}`}>
      <span className={s.beam} aria-hidden="true" />
      <div data-gather data-reveal className={s.reveal}>
        <h2>
          Where <em>everything</em> begins.
        </h2>
        <p className={s.text}>Tell ATOM what you&apos;re working towards. It takes it from there.</p>
        <div className={s["final-actions"]}>
          <Link href="/sign-up" className={`${b.btn} ${b.solid}`}>
            Create your account
          </Link>
          <Link href="/sign-in" className={`${b.btn} ${b.glass}`}>
            Sign in
          </Link>
        </div>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className={s.footer}>
      <a href="#top" aria-label="ATOM, back to top">
        <Logo className="gap-2.5 text-[17px]" />
      </a>
      <nav aria-label="Footer">
        <a href="#about">About</a>
        <a href="#how-it-works">How it works</a>
        <a href="#features">Features</a>
        <a href="#faqs">FAQs</a>
        <Link href="/sign-in">Sign in</Link>
      </nav>
      <a href="#top">Back to top</a>
    </footer>
  );
}
