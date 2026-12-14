"use client";

import { Lightbulb } from "lucide-react";
import type { Finding, FindingChoice } from "@atom/contracts";
import { ChatCard } from "@/components/atom/chat-card";
import { SourceList } from "@/components/atom/source-list";
import { Button } from "@/components/ui/button";
import { engine } from "@/lib/engine";
import type { Surfaced } from "@/lib/events/reducer";
import { useAction } from "@/lib/use-action";

/** ATOM found something that matters for a decision right now. */
export function SurfacedCard({
  conversationId,
  item,
  finding,
  assumption,
}: {
  conversationId: string;
  item: Surfaced;
  finding: Finding;
  /** What ATOM assumed when it found this. */
  assumption: string | undefined;
}) {
  const action = useAction();
  const isCurrent = finding.validity === "current";

  // Whatever the user chose, an old finding shouldn't look like good advice.
  if (item.choice || !isCurrent) {
    const outcome =
      item.choice === "used"
        ? "You used this finding"
        : item.choice === "dismissed"
          ? "You dismissed this finding"
          : "This finding no longer matters";
    return (
      <ChatCard label="Finding" isQuiet>
        <p className="py-1 text-muted-foreground">
          {outcome}: {finding.summary}
          {!isCurrent && ` Out of date now. ${finding.validity_reason ?? ""}`}
        </p>
      </ChatCard>
    );
  }

  const respond = (choice: FindingChoice) =>
    action.run(() => engine.respondToFinding(conversationId, item.findingId, choice));

  return (
    <ChatCard label="Finding for you to decide about">
      <p className="flex items-center gap-2 text-xs text-primary">
        <Lightbulb aria-hidden="true" className="size-3.5" />
        ATOM found something you can use now
      </p>
      <h3 className="mt-1.5 font-semibold">{finding.summary}</h3>
      <SourceList evidence={finding.evidence} />
      <dl className="mt-3 space-y-2">
        <div>
          <dt className="text-xs text-muted-foreground">Why it matters now</dt>
          <dd>{item.why}</dd>
        </div>
        {assumption && (
          <div>
            <dt className="text-xs text-muted-foreground">True only if</dt>
            <dd>{assumption}</dd>
          </div>
        )}
      </dl>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button className="h-11 px-4 lg:h-9" disabled={action.isBusy} onClick={() => respond("used")}>
          Use it
        </Button>
        <Button
          variant="outline"
          className="h-11 px-4 lg:h-9"
          disabled={action.isBusy}
          onClick={() => respond("dismissed")}
        >
          Dismiss
        </Button>
      </div>
      {action.problem}
    </ChatCard>
  );
}
