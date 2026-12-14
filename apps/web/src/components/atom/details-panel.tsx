"use client";

import { useRef, useState } from "react";
import type { Finding, Task, TaskStatus } from "@atom/contracts";
import { SourceList } from "@/components/atom/source-list";
import { TaskOrbit } from "@/components/atom/task-orbit";
import { AnswerForm } from "@/components/atom/answer-form";
import { UnderstoodTab } from "@/components/atom/understood-tab";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { Activity, ConversationState } from "@/lib/events/reducer";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";

/** The order the groups appear in: what needs the user comes first. */
const taskGroups: { status: TaskStatus; title: string; dot: string; planet: string }[] = [
  { status: "needs_input", title: "Needs your input", dot: "bg-primary", planet: "text-primary ring-2 ring-primary/60 ring-offset-3 ring-offset-background shadow-planet" },
  { status: "running", title: "Running", dot: "bg-chart-2 motion-safe:animate-pulse", planet: "text-chart-2 shadow-planet motion-safe:animate-pulse" },
  { status: "queued", title: "Waiting", dot: "border border-muted-foreground", planet: "text-muted-foreground opacity-50" },
  { status: "done", title: "Done", dot: "bg-chart-3", planet: "text-chart-3 shadow-planet" },
  { status: "failed", title: "Failed", dot: "bg-destructive", planet: "text-destructive shadow-planet" },
  { status: "cancelled", title: "Cancelled", dot: "bg-muted-foreground", planet: "text-muted-foreground opacity-30 scale-60" },
];

const validityLabel: Record<Finding["validity"], string> = {
  current: "Up to date",
  stale: "Out of date",
  superseded: "Replaced",
};

/** Nothing waits for a task that was cancelled or went wrong. */
function isUnfinished(status: TaskStatus): boolean {
  return status === "queued" || status === "running" || status === "needs_input";
}

type Tab = keyof ConversationState["updates"];

/** On large screens only this part scrolls, so the tabs stay in reach. */
const tabContentStyle =
  "animate-in fade-in duration-300 motion-reduce:animate-none lg:-mr-4 lg:min-h-0 lg:overflow-y-auto lg:pr-4";

export function DetailsPanel({
  id,
  conversationId,
  state,
  isConnected,
  canAnswer,
  onAnswer,
  children,
}: {
  id: string;
  /** Null until a new conversation gets its first message. */
  conversationId: string | null;
  state: ConversationState;
  /** False while live updates can't get through. */
  isConnected: boolean;
  /** False while ATOM is still replying. */
  canAnswer: boolean;
  onAnswer: (taskId: string, text: string) => void;
  /** Shown below the tabs. */
  children?: React.ReactNode;
}) {
  const [tab, setTab] = useState<Tab>("work");
  // How many updates each tab had when the user last looked at it.
  const [viewed, setViewed] = useState({ work: 0, findings: 0, understood: 0 });

  function changeTab(next: Tab) {
    setViewed({ ...viewed, [tab]: state.updates[tab] });
    setTab(next);
  }

  const newCount = (name: Tab) =>
    tab === name ? 0 : state.updates[name] - viewed[name];

  return (
    <aside
      id={id}
      aria-label="ATOM's work"
      className="min-w-0 border-t bg-sidebar p-4 max-lg:edge-fade-x lg:flex lg:min-h-0 lg:flex-col lg:border-t-0 lg:border-l lg:edge-fade-y"
    >
      <p role="status" className="sr-only">
        {state.activity[0]?.text}
      </p>
      {!isConnected && (
        <p role="alert" className="mb-3 rounded-lg bg-destructive/10 px-3 py-2 text-sm">
          Live updates stopped. Trying to reconnect…
        </p>
      )}
      <Tabs value={tab} onValueChange={(value) => changeTab(value as Tab)} className="gap-4 lg:min-h-0 lg:flex-1">
        <TabsList className="w-full shrink-0 bg-foreground/6 group-data-horizontal/tabs:h-13 lg:group-data-horizontal/tabs:h-9">
          <TabsTrigger value="work">
            Work
            <NewCount count={newCount("work")} />
          </TabsTrigger>
          <TabsTrigger value="findings">
            Findings
            <NewCount count={newCount("findings")} />
          </TabsTrigger>
          <TabsTrigger value="understood">
            Understood
            <NewCount count={newCount("understood")} />
          </TabsTrigger>
        </TabsList>
        <TabsContent value="work" className={tabContentStyle}>
          <WorkTab state={state} canAnswer={canAnswer} onAnswer={onAnswer} />
        </TabsContent>
        <TabsContent value="findings" className={tabContentStyle}>
          <FindingsTab findings={state.findings} />
        </TabsContent>
        <TabsContent value="understood" className={tabContentStyle}>
          {state.understanding && conversationId ? (
            <UnderstoodTab conversationId={conversationId} understanding={state.understanding} />
          ) : (
            <Empty>ATOM will write down your goal and decisions here.</Empty>
          )}
        </TabsContent>
      </Tabs>
      {children}
    </aside>
  );
}

function NewCount({ count }: { count: number }) {
  if (count === 0) return null;
  return (
    <span className="min-w-5 rounded-full bg-primary px-1.5 text-xs leading-5 text-primary-foreground tabular-nums">
      {count}
      <span className="sr-only"> new</span>
    </span>
  );
}

function WorkTab({
  state,
  canAnswer,
  onAnswer,
}: {
  state: ConversationState;
  canAnswer: boolean;
  onAnswer: (taskId: string, text: string) => void;
}) {
  const list = useRef<HTMLDivElement>(null);
  /** The task the user points at, in the list or among the planets. */
  const [activeId, setActiveId] = useState<string | null>(null);

  function showTask(id: string) {
    const row = list.current?.querySelector<HTMLElement>(`[data-task="${id}"]`);
    row?.focus({ preventScroll: true });
    row?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    setActiveId(id);
  }

  if (state.tasks.length === 0) {
    const isWaiting = state.plans.some(({ plan }) => plan.status === "proposed");
    return (
      <Empty>
        {isWaiting
          ? "Approve the plan in the chat, and the tasks start here."
          : "Tasks will show up here once ATOM starts working."}
      </Empty>
    );
  }

  return (
    <div ref={list} className="space-y-6">
      <TaskOrbit
        planets={state.tasks.map(({ id, title, status }) => {
          const group = taskGroups.find((item) => item.status === status);
          return {
            id,
            title,
            status: group?.title ?? status,
            className: group?.planet ?? "",
            isLeaving: status === "cancelled",
          };
        })}
        activeId={activeId}
        onActiveChange={setActiveId}
        onSelect={showTask}
      />
      {taskGroups.map(({ status, title, dot }) => {
        const tasks = state.tasks.filter((task) => task.status === status);
        if (tasks.length === 0) return null;
        return (
          <section key={status}>
            <SectionTitle>
              <span aria-hidden="true" className={cn("mr-2 inline-block size-2 rounded-full", dot)} />
              {title}{" "}
              <span className="font-normal text-muted-foreground tabular-nums">{tasks.length}</span>
            </SectionTitle>
            <ul className="divide-y border-y">
              {tasks.map((task) => (
                <TaskRow
                  key={task.id}
                  task={task}
                  note={state.notes[task.id]}
                  waitsFor={state.tasks
                    .filter(({ id, status }) => task.depends_on.includes(id) && isUnfinished(status))
                    .map((other) => other.title)}
                  isActive={task.id === activeId}
                  onActiveChange={(isActive) => setActiveId(isActive ? task.id : null)}
                >
                  {task.status === "needs_input" && (
                    <AnswerForm canSend={canAnswer} onSend={(text) => onAnswer(task.id, text)} />
                  )}
                </TaskRow>
              ))}
            </ul>
          </section>
        );
      })}
      <ActivityFeed activity={state.activity} />
    </div>
  );
}

function TaskRow({
  task,
  note,
  waitsFor,
  isActive,
  onActiveChange,
  children,
}: {
  task: Task;
  note: string | undefined;
  /** Titles of the unfinished tasks it depends on. */
  waitsFor: string[];
  isActive: boolean;
  onActiveChange: (isActive: boolean) => void;
  children?: React.ReactNode;
}) {
  return (
    <li
      data-task={task.id}
      tabIndex={-1}
      onPointerEnter={() => onActiveChange(true)}
      onPointerLeave={() => onActiveChange(false)}
      onFocus={() => onActiveChange(true)}
      onBlur={() => onActiveChange(false)}
      className={cn(
        "animate-in py-3 transition-[background-color,box-shadow] duration-500 outline-none fade-in slide-in-from-top-1 motion-reduce:animate-none",
        isActive && "bg-foreground/5 shadow-[-0.5rem_0_0_0,0.5rem_0_0_0] shadow-foreground/5",
      )}
    >
      <h3 className={cn("font-medium", task.status === "cancelled" && "text-muted-foreground")}>
        {task.title}
      </h3>
      <p className="mt-0.5 text-muted-foreground">{task.instructions}</p>
      {note && (
        <p className={cn("mt-1", task.status === "failed" && "text-destructive")}>{note}</p>
      )}
      {task.status === "queued" && waitsFor.length > 0 && (
        <p className="mt-1 text-xs text-muted-foreground">Waits for: {waitsFor.join(", ")}</p>
      )}
      {children}
    </li>
  );
}

function ActivityFeed({ activity }: { activity: Activity[] }) {
  if (activity.length === 0) return null;
  return (
    <section>
      <SectionTitle>Activity</SectionTitle>
      <ol className="space-y-2 text-xs text-muted-foreground">
        {activity.map((item) => (
          <li
            key={item.id}
            className="flex animate-in gap-3 duration-500 fade-in motion-reduce:animate-none"
          >
            <time dateTime={item.created_at} className="shrink-0 tabular-nums">
              {item.isLive
                ? new Date(item.created_at).toLocaleTimeString("en-GB")
                : formatDate(item.created_at)}
            </time>
            <span>{item.text}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

const findingFilters = {
  all: { label: "All", empty: "" },
  current: { label: "Up to date", empty: "Nothing here is up to date anymore." },
  old: { label: "Out of date", empty: "Everything ATOM found is up to date." },
};

function FindingsTab({ findings }: { findings: Finding[] }) {
  const [filter, setFilter] = useState<keyof typeof findingFilters>("all");
  if (findings.length === 0) return <Empty>What ATOM finds will be saved here, with sources.</Empty>;

  const isCurrent = (finding: Finding) => finding.validity === "current";
  const groups = {
    all: findings,
    current: findings.filter(isCurrent),
    old: findings.filter((finding) => !isCurrent(finding)),
  };
  const shown = groups[filter];

  return (
    <>
      <div role="group" aria-label="Show findings" className="mb-4 flex flex-wrap gap-1.5">
        {(Object.keys(findingFilters) as (keyof typeof findingFilters)[]).map((name) => (
          <Button
            key={name}
            variant={filter === name ? "secondary" : "outline"}
            aria-pressed={filter === name}
            className={cn("h-11 rounded-full px-3 font-normal lg:h-7", filter !== name && "text-muted-foreground")}
            onClick={() => setFilter(name)}
          >
            {findingFilters[name].label}{" "}
            <span className="tabular-nums">{groups[name].length}</span>
          </Button>
        ))}
      </div>
      {shown.length === 0 && <Empty>{findingFilters[filter].empty}</Empty>}
      <ul className="divide-y">
        {shown.map((finding) => (
          <li
            key={finding.id}
            className="animate-in space-y-2 py-4 duration-500 fade-in first:pt-0 motion-reduce:animate-none"
          >
            <Badge variant={isCurrent(finding) ? "secondary" : "outline"}>
              {validityLabel[finding.validity]}
            </Badge>
            <h3 className={cn("font-medium", !isCurrent(finding) && "text-muted-foreground")}>
              {finding.summary}
            </h3>
            {finding.validity_reason && <p>{finding.validity_reason}</p>}
            <SourceList evidence={finding.evidence} />
          </li>
        ))}
      </ul>
    </>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h2 className="mb-1 font-semibold">{children}</h2>;
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="py-8 text-center text-muted-foreground">{children}</p>;
}
