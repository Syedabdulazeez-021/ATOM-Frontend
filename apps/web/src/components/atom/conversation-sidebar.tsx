"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import type { Conversation } from "@atom/contracts";
import { Logo } from "@/components/atom/logo";
import { SignOutLink } from "@/components/atom/sign-out-link";
import { Button, buttonVariants } from "@/components/ui/button";
import { formatDate } from "@/lib/format";
import { conversationPath, NEW_CONVERSATION_PATH } from "@/lib/paths";
import { cn } from "@/lib/utils";

/** On small screens this becomes a top bar, with the conversations in a row. */
export function ConversationSidebar({
  conversations,
  hasFailed,
  onRetry,
  activeId,
  onNew,
}: {
  /** Null while they load. */
  conversations: Conversation[] | null;
  hasFailed: boolean;
  onRetry: () => void;
  /** Null in a new conversation. */
  activeId: string | null;
  /** Empties a new conversation that is open already. */
  onNew: () => void;
}) {
  const startAgain = activeId === null ? onNew : undefined;
  const list = useRef<HTMLDivElement>(null);

  // On a phone the list scrolls sideways, so bring the open one into view.
  useEffect(() => {
    const active = list.current?.querySelector<HTMLElement>("[aria-current]");
    if (list.current && active) list.current.scrollLeft = active.offsetLeft - 16;
  }, [activeId, conversations]);

  return (
    <aside className="flex flex-wrap items-center justify-between gap-x-3 border-b bg-sidebar px-4 pt-2 max-lg:edge-fade-x lg:edge-fade-y lg:min-h-0 lg:flex-col lg:flex-nowrap lg:items-stretch lg:justify-start lg:gap-5 lg:border-r lg:border-b-0 lg:p-4">
      <Link
        href={NEW_CONVERSATION_PATH}
        onClick={startAgain}
        aria-label="ATOM, new conversation"
        className="inline-flex min-h-11 items-center rounded-md lg:px-1"
      >
        <Logo />
      </Link>
      <Link
        href={NEW_CONVERSATION_PATH}
        onClick={startAgain}
        className={cn(buttonVariants({ variant: "outline" }), "h-11 px-3 lg:h-10")}
      >
        <Plus aria-hidden="true" />
        New conversation
      </Link>
      <nav
        aria-label="Conversations"
        className="flex w-full min-w-0 items-center gap-1 py-1 lg:min-h-0 lg:flex-1 lg:flex-col lg:items-stretch lg:gap-3 lg:py-0"
      >
        <div
          ref={list}
          className="relative flex min-w-0 flex-1 gap-1 overflow-x-auto lg:min-h-0 lg:flex-col lg:overflow-x-hidden lg:overflow-y-auto"
        >
          {hasFailed && (
            <div role="alert" className="flex items-center gap-3 text-sm lg:block lg:space-y-2 lg:px-1">
              <p className="text-muted-foreground">Your conversations didn&apos;t load.</p>
              <Button variant="outline" className="h-11 lg:h-9" onClick={onRetry}>
                Try again
              </Button>
            </div>
          )}
          {!conversations && !hasFailed && (
            <p role="status" className="py-3 text-sm text-muted-foreground lg:px-3">
              Loading…
            </p>
          )}
          {conversations?.map((conversation) => {
            const active = conversation.id === activeId;
            return (
              <Link
                key={conversation.id}
                href={conversationPath(conversation.id)}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative max-w-60 shrink-0 truncate rounded-md px-3 py-3 text-sm text-muted-foreground transition-colors hover:bg-foreground/5 hover:text-foreground lg:max-w-none lg:py-2",
                  active && "bg-foreground/8 text-foreground",
                )}
              >
                {conversation.title}
                {/* Glows while ATOM works. The task list says the same in words. */}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute top-2 right-2 size-1.5 rounded-full bg-chart-2 opacity-0 transition-opacity duration-700 in-data-[mood=thinking]:opacity-100 in-data-[mood=working]:opacity-100 in-data-[mood=thinking]:motion-safe:animate-pulse in-data-[mood=working]:motion-safe:animate-pulse"
                  />
                )}
                <time
                  dateTime={conversation.created_at}
                  className="mt-0.5 block text-xs text-muted-foreground max-lg:hidden"
                >
                  {formatDate(conversation.created_at)}
                </time>
              </Link>
            );
          })}
        </div>
        <SignOutLink className="shrink-0 rounded-md px-3 py-3 text-sm text-muted-foreground transition-colors hover:text-foreground lg:self-end lg:py-2" />
      </nav>
    </aside>
  );
}
