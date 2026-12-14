import { Ban, Check, Clock, RefreshCw } from "lucide-react";
import type { Finding, Task, TaskEffect } from "@atom/contracts";
import { ChatCard } from "@/components/atom/chat-card";
import type { Change } from "@/lib/events/reducer";
import { cn } from "@/lib/utils";

const groups: {
  effect: TaskEffect["effect"];
  title: string;
  icon: typeof Check;
  color: string;
}[] = [
  { effect: "kept", title: "Keeping", icon: Check, color: "text-chart-3" },
  { effect: "revised", title: "Changing", icon: RefreshCw, color: "text-chart-2" },
  { effect: "stopped", title: "Stopping", icon: Ban, color: "text-destructive" },
];

/** What a new direction did to the work: kept, changed, stopped and out of date. */
export function ChangeCard({
  change,
  tasks,
  findings,
}: {
  change: Change;
  tasks: Task[];
  findings: Finding[];
}) {
  const stale = change.staleFindingIds.flatMap((id) => findings.find((item) => item.id === id) ?? []);
  const rows = [
    ...groups.map(({ effect, ...group }) => ({
      ...group,
      items: change.tasks
        .filter((task) => task.effect === effect)
        .map(({ task_id, reason }) => ({
          id: task_id,
          title: tasks.find((task) => task.id === task_id)?.title ?? "A task",
          reason,
        })),
    })),
    {
      title: "Out of date",
      icon: Clock,
      color: "text-muted-foreground",
      items: stale.map(({ id, summary, validity_reason }) => ({
        id,
        title: summary,
        reason: validity_reason ?? "",
      })),
    },
  ].filter(({ items }) => items.length > 0);

  // One after the other, in step with the tasks that change in the Work tab.
  const order = rows.flatMap(({ items }) => items.map(({ id }) => id));

  return (
    <ChatCard label="What changed" isQuiet>
      <h3 className="pt-2 font-semibold">{change.summary}</h3>
      <div className="mt-3 space-y-4 pb-2">
        {rows.map(({ title, icon: Icon, color, items }) => (
          <section key={title}>
            <h4 className={cn("flex items-center gap-2 text-xs font-medium", color)}>
              <Icon aria-hidden="true" className="size-3.5" />
              {title} {items.length}
            </h4>
            <ul className="mt-1.5 space-y-2 pl-5.5">
              {items.map(({ id, title: name, reason }) => (
                <li
                  key={id}
                  className="animate-in fill-mode-both duration-500 fade-in slide-in-from-left-3 motion-reduce:animate-none"
                  style={{ animationDelay: `${300 + order.indexOf(id) * 250}ms` }}
                >
                  <p className={cn("font-medium", title === "Stopping" && "line-through decoration-foreground/40")}>
                    {name}
                  </p>
                  <p className="text-muted-foreground">{reason}</p>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </ChatCard>
  );
}
