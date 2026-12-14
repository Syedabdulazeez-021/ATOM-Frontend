"use client";

import { useRef, useState } from "react";
import { CornerDownRight, Plus, Trash2 } from "lucide-react";
import type { Task } from "@atom/contracts";
import { ChatCard } from "@/components/atom/chat-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { engine } from "@/lib/engine";
import type { PlanItem } from "@/lib/events/reducer";
import { createId } from "@/lib/id";
import { useAction } from "@/lib/use-action";

const outcome = {
  approved: "You approved this plan",
  cancelled: "You cancelled this plan",
  superseded: "A newer plan replaced this one",
};

/** The tasks ATOM wants to do. Nothing starts until the user approves them. */
export function PlanCard({ item: { plan, tasks: proposed } }: { item: PlanItem }) {
  const [tasks, setTasks] = useState(proposed);
  const [isEditing, setIsEditing] = useState(false);
  const list = useRef<HTMLOListElement>(null);
  const action = useAction();

  if (plan.status !== "proposed") {
    return (
      <ChatCard label="Plan" isQuiet>
        <details>
          <summary className="cursor-pointer rounded-sm py-3 lg:py-1 text-muted-foreground transition-colors hover:text-foreground">
            {outcome[plan.status]}, with {proposed.length} {proposed.length === 1 ? "task" : "tasks"}
          </summary>
          <TaskList tasks={proposed} />
        </details>
      </ChatCard>
    );
  }

  const isBlank = tasks.some((task) => task.title.trim() === "");
  const isChanged = tasks !== proposed;

  function rename(id: string, title: string) {
    setTasks(tasks.map((task) => (task.id === id ? { ...task, title } : task)));
  }

  function remove(id: string) {
    setTasks(
      tasks
        .filter((task) => task.id !== id)
        .map((task) => ({ ...task, depends_on: task.depends_on.filter((other) => other !== id) })),
    );
  }

  function add() {
    const task: Task = {
      id: `${plan.id}-${createId().slice(0, 8)}`,
      plan_id: plan.id,
      title: "",
      instructions: "You added this task.",
      depends_on: [],
      assumption_ids: [],
      status: "queued",
      agent_kind: "research",
    };
    setTasks([...tasks, task]);
    // Once the new row is on the page, type in it right away.
    requestAnimationFrame(() => [...(list.current?.querySelectorAll("input") ?? [])].at(-1)?.focus());
  }

  function approve() {
    const named = tasks.map((task) => ({ ...task, title: task.title.trim() }));
    void action.run(() => engine.approvePlan(plan, named));
  }

  return (
    <ChatCard label="Plan to approve">
      <h3 className="font-semibold">Is this plan okay?</h3>
      <p className="mt-0.5 text-muted-foreground">Nothing starts until you approve it.</p>
      {isEditing ? (
        <ol ref={list} className="mt-3 space-y-2">
          {tasks.map((task, index) => (
            <li key={task.id} className="flex items-center gap-1">
              <Input
                aria-label={`Name of task ${index + 1}`}
                placeholder="What should ATOM do?"
                value={task.title}
                onChange={(event) => rename(task.id, event.target.value)}
                className="h-11 lg:h-9"
              />
              <Button
                variant="ghost"
                aria-label={`Remove ${task.title || `task ${index + 1}`}`}
                disabled={tasks.length === 1}
                className="size-11 shrink-0 text-muted-foreground lg:size-9"
                onClick={() => remove(task.id)}
              >
                <Trash2 aria-hidden="true" />
              </Button>
            </li>
          ))}
          <li>
            <Button variant="ghost" className="h-11 text-primary lg:h-9" onClick={add}>
              <Plus aria-hidden="true" />
              Add a task
            </Button>
          </li>
        </ol>
      ) : (
        <TaskList tasks={tasks} />
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        <Button className="h-11 px-4 lg:h-9" disabled={action.isBusy || isBlank} onClick={approve}>
          {action.isBusy ? "One moment…" : isChanged ? "Approve with my changes" : "Approve"}
        </Button>
        <Button
          variant="outline"
          className="h-11 px-4 lg:h-9"
          disabled={action.isBusy || (isEditing && isBlank)}
          onClick={() => setIsEditing(!isEditing)}
        >
          {isEditing ? "Done editing" : "Edit"}
        </Button>
        <Button
          variant="ghost"
          className="h-11 px-4 text-muted-foreground lg:h-9"
          disabled={action.isBusy}
          onClick={() => action.run(() => engine.cancelPlan(plan))}
        >
          Cancel plan
        </Button>
      </div>
      {isBlank && <p className="mt-2 text-muted-foreground">Give every task a name first.</p>}
      {action.problem}
    </ChatCard>
  );
}

function TaskList({ tasks }: { tasks: Task[] }) {
  const titles = new Map(tasks.map((task) => [task.id, task.title]));
  return (
    <ol className="mt-3 space-y-3">
      {tasks.map((task, index) => {
        const after = task.depends_on.flatMap((id) => titles.get(id) ?? []);
        return (
          <li key={task.id} className="flex gap-3">
            <span aria-hidden="true" className="w-4 shrink-0 text-right text-muted-foreground tabular-nums">
              {index + 1}
            </span>
            <div className="min-w-0">
              <h4 className="font-medium wrap-anywhere">{task.title}</h4>
              <p className="text-muted-foreground">{task.instructions}</p>
              {after.length > 0 && (
                <p className="mt-0.5 flex gap-1.5 text-xs text-primary">
                  <CornerDownRight aria-hidden="true" className="mt-0.5 size-3 shrink-0" />
                  Starts after: {after.join(", ")}
                </p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
