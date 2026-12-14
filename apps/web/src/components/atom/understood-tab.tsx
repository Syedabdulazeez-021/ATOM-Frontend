"use client";

import { useState } from "react";
import { Pencil } from "lucide-react";
import type { AssumptionStatus, Correction, Understanding } from "@atom/contracts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { engine } from "@/lib/engine";
import { useAction } from "@/lib/use-action";
import { cn } from "@/lib/utils";

const assumptionLabel: Record<AssumptionStatus, string> = {
  assumed: "Not confirmed",
  confirmed: "Confirmed",
  rejected: "No longer true",
};

type Correct = (correction: Correction) => Promise<void>;

/** What ATOM believes the user wants. The user can fix every line of it. */
export function UnderstoodTab({
  conversationId,
  understanding,
}: {
  conversationId: string;
  understanding: Understanding;
}) {
  const correct: Correct = (correction) => engine.correctUnderstanding(conversationId, correction);
  const { goal, decisions, open_questions, assumptions } = understanding;

  return (
    <div className="space-y-6">
      <p className="text-muted-foreground">Something wrong? Fix it, and ATOM updates the work.</p>
      <Section title="Goal">
        <li>
          <EditableText text={goal} onSave={(text) => correct({ item: "goal", text })} />
        </li>
      </Section>
      {decisions.length > 0 && (
        <Section title="Decided">
          {decisions.map((from) => (
            <li key={from}>
              <EditableText
                text={from}
                canRemove
                onSave={(text) => correct({ item: "decision", from, text })}
              />
            </li>
          ))}
        </Section>
      )}
      {open_questions.length > 0 && (
        <Section title="Still to decide">
          {open_questions.map((from) => (
            <li key={from}>
              <EditableText
                text={from}
                canRemove
                onSave={(text) => correct({ item: "open_question", from, text })}
              />
            </li>
          ))}
        </Section>
      )}
      {assumptions.length > 0 && (
        <Section title="Assumptions">
          {assumptions.map(({ id, text, status }) => (
            <li key={id}>
              <EditableText
                text={text}
                className={cn(status === "rejected" && "text-muted-foreground line-through")}
                // Fixing an assumption also means the new version is right.
                onSave={(next) =>
                  correct({ item: "assumption", id, text: next, status: "confirmed" })
                }
              />
              <AssumptionStatusRow
                text={text}
                status={status}
                onChange={(next) => correct({ item: "assumption", id, text, status: next })}
              />
            </li>
          ))}
        </Section>
      )}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="mb-1 font-semibold">{title}</h2>
      <ul className="divide-y border-y *:py-1.5">{children}</ul>
    </section>
  );
}

function EditableText({
  text,
  canRemove = false,
  className,
  onSave,
}: {
  text: string;
  canRemove?: boolean;
  className?: string;
  /** Gets an empty text when the user removes it. */
  onSave: (text: string) => Promise<void>;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const [hasEdited, setHasEdited] = useState(false);
  const action = useAction();

  function close() {
    setDraft(null);
    setHasEdited(true);
  }

  async function save(next: string) {
    if (next === text || (await action.run(() => onSave(next)))) close();
  }

  if (draft === null) {
    return (
      <div className="flex items-start justify-between gap-2">
        <p className={cn("min-w-0 py-3 wrap-anywhere lg:py-1.5", className)}>{text}</p>
        <Button
          // Back where the keyboard was before the edit.
          autoFocus={hasEdited}
          variant="ghost"
          aria-label={`Edit: ${text}`}
          className="size-11 shrink-0 text-muted-foreground lg:size-8"
          onClick={() => setDraft(text)}
        >
          <Pencil aria-hidden="true" className="size-3.5" />
        </Button>
      </div>
    );
  }

  const next = draft.trim();
  return (
    <form
      className="animate-in space-y-2 py-1.5 duration-200 fade-in motion-reduce:animate-none"
      onSubmit={(event) => {
        event.preventDefault();
        if (next) void save(next);
      }}
    >
      <Textarea
        autoFocus
        aria-label="Corrected text"
        rows={1}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Escape") close();
          if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault();
            if (next) void save(next);
          }
        }}
        className="min-h-10"
      />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" className="h-11 lg:h-8" disabled={!next || action.isBusy}>
          Save
        </Button>
        <Button type="button" variant="outline" className="h-11 lg:h-8" onClick={close}>
          Cancel
        </Button>
        {canRemove && (
          <Button
            type="button"
            variant="ghost"
            className="ml-auto h-11 text-muted-foreground lg:h-8"
            disabled={action.isBusy}
            onClick={() => save("")}
          >
            Remove
          </Button>
        )}
      </div>
      {action.problem}
    </form>
  );
}

function AssumptionStatusRow({
  text,
  status,
  onChange,
}: {
  text: string;
  status: AssumptionStatus;
  onChange: (status: AssumptionStatus) => Promise<void>;
}) {
  const action = useAction();
  const set = (next: AssumptionStatus) => action.run(() => onChange(next));

  return (
    <div className="mb-1 flex flex-wrap items-center gap-x-1 gap-y-1">
      <Badge variant={status === "confirmed" ? "secondary" : "outline"} className="mr-1">
        {assumptionLabel[status]}
      </Badge>
      {status !== "confirmed" && (
        <Button
          variant="ghost"
          size="sm"
          aria-label={`This is true: ${text}`}
          className="h-11 text-primary lg:h-7"
          disabled={action.isBusy}
          onClick={() => set("confirmed")}
        >
          That&apos;s true
        </Button>
      )}
      {status !== "rejected" && (
        <Button
          variant="ghost"
          size="sm"
          aria-label={`This is not true: ${text}`}
          className="h-11 text-muted-foreground lg:h-7"
          disabled={action.isBusy}
          onClick={() => set("rejected")}
        >
          That&apos;s not true
        </Button>
      )}
      {action.problem}
    </div>
  );
}
