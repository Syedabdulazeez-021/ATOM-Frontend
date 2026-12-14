"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { MoreHorizontal, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { Menu } from "@base-ui/react/menu";
import type { Conversation } from "@atom/contracts";
import { AccountMenu } from "@/components/atom/account-menu";
import { Logo } from "@/components/atom/logo";
import { Button, buttonVariants } from "@/components/ui/button";
import { ConfirmDialog, Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { notify } from "@/components/ui/toaster";
import { engine } from "@/lib/engine";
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
  onRenamed,
  onDeleted,
}: {
  conversations: Conversation[] | null;
  hasFailed: boolean;
  onRetry: () => void;
  activeId: string | null;
  onNew: () => void;
  onRenamed: (id: string, title: string) => void;
  onDeleted: (id: string) => void;
}) {
  const startAgain = activeId === null ? onNew : undefined;
  const list = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [renaming, setRenaming] = useState<Conversation | null>(null);
  const [deleting, setDeleting] = useState<Conversation | null>(null);

  const shown = useMemo(() => {
    const text = query.trim().toLowerCase();
    if (!text || !conversations) return conversations;
    return conversations.filter((c) => c.title.toLowerCase().includes(text));
  }, [conversations, query]);

  useEffect(() => {
    const active = list.current?.querySelector<HTMLElement>("[aria-current]");
    if (list.current && active) list.current.scrollLeft = active.offsetLeft - 16;
  }, [activeId, conversations]);

  return (
    <aside className="flex flex-wrap items-center justify-between gap-x-3 border-b bg-sidebar/70 px-4 pt-2 backdrop-blur-xl max-lg:edge-fade-x lg:edge-fade-y lg:min-h-0 lg:flex-col lg:flex-nowrap lg:items-stretch lg:justify-start lg:gap-4 lg:border-r lg:border-b-0 lg:p-4">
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

      {/* Search: full width on desktop, hidden on the phone top bar to save room. */}
      <div className="relative w-full max-lg:hidden">
        <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          aria-label="Search conversations"
          placeholder="Search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          className="h-10 rounded-xl bg-background/40 pr-9 pl-9"
        />
        {query && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => setQuery("")}
            className="absolute top-1/2 right-2 grid size-7 -translate-y-1/2 place-items-center rounded-md text-muted-foreground hover:text-foreground"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        )}
      </div>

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
            <div role="status" className="space-y-2 py-2 max-lg:hidden">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="h-12 animate-pulse rounded-lg bg-foreground/5" style={{ animationDelay: `${i * 90}ms` }} />
              ))}
              <span className="sr-only">Loading conversations…</span>
            </div>
          )}
          {shown?.length === 0 && conversations && conversations.length > 0 && (
            <p className="px-1 py-3 text-sm text-muted-foreground max-lg:hidden">No conversations match &ldquo;{query}&rdquo;.</p>
          )}
          {shown?.map((conversation) => {
            const active = conversation.id === activeId;
            const example = engine.isExample(conversation.id);
            return (
              <div key={conversation.id} className="group/row relative flex shrink-0 items-center max-lg:contents">
                <Link
                  href={conversationPath(conversation.id)}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "relative w-full max-w-60 truncate rounded-lg px-3 py-3 pr-9 text-sm text-muted-foreground transition-colors hover:bg-foreground/5 hover:text-foreground lg:max-w-none lg:py-2",
                    active && "bg-foreground/8 text-foreground",
                  )}
                >
                  <span className="truncate">{conversation.title}</span>
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute top-2.5 right-2.5 size-1.5 rounded-full bg-chart-2 opacity-0 transition-opacity duration-700 in-data-[mood=thinking]:opacity-100 in-data-[mood=working]:opacity-100 in-data-[mood=thinking]:motion-safe:animate-pulse in-data-[mood=working]:motion-safe:animate-pulse lg:group-hover/row:opacity-0"
                    />
                  )}
                  <span className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground max-lg:hidden">
                    <time dateTime={conversation.created_at}>{formatDate(conversation.created_at)}</time>
                    {example && <span className="rounded-full bg-foreground/8 px-1.5 text-[0.65rem] tracking-wide text-muted-foreground uppercase">Example</span>}
                  </span>
                </Link>
                {!example && (
                  <RowMenu
                    onRename={() => setRenaming(conversation)}
                    onDelete={() => setDeleting(conversation)}
                  />
                )}
              </div>
            );
          })}
        </div>
        <AccountMenu />
      </nav>

      {renaming && (
        <RenameDialog
          conversation={renaming}
          onClose={() => setRenaming(null)}
          onRenamed={onRenamed}
        />
      )}
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Delete this conversation?"
        description={
          <>
            <span className="font-medium text-foreground">{deleting?.title}</span> and its plan, findings and history will be
            removed. This can&apos;t be undone.
          </>
        }
        confirmLabel="Delete"
        busyLabel="Deleting…"
        danger
        onConfirm={async () => {
          if (!deleting) return;
          await engine.deleteConversation(deleting.id);
          onDeleted(deleting.id);
          notify.success("Conversation deleted");
          setDeleting(null);
        }}
      />
    </aside>
  );
}

function RowMenu({ onRename, onDelete }: { onRename: () => void; onDelete: () => void }) {
  const itemStyle =
    "flex h-9 cursor-pointer items-center gap-2.5 rounded-md px-2.5 text-sm outline-none select-none data-highlighted:bg-foreground/8 [&_svg]:size-4 [&_svg]:text-muted-foreground";
  return (
    <Menu.Root modal={false}>
      <Menu.Trigger
        aria-label="Conversation options"
        className="absolute right-1.5 grid size-8 place-items-center rounded-lg text-muted-foreground opacity-0 transition-opacity hover:bg-foreground/10 hover:text-foreground focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none aria-expanded:bg-foreground/10 aria-expanded:opacity-100 group-hover/row:opacity-100 max-lg:hidden"
      >
        <MoreHorizontal className="size-4" aria-hidden="true" />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner side="bottom" align="end" sideOffset={4} className="z-50">
          <Menu.Popup className="w-44 origin-(--transform-origin) rounded-xl border bg-popover/90 p-1.5 text-popover-foreground shadow-2xl shadow-black/60 backdrop-blur-xl transition-[opacity,scale] duration-150 data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0">
            <Menu.Item className={itemStyle} onClick={onRename}>
              <Pencil aria-hidden="true" /> Rename
            </Menu.Item>
            <Menu.Item
              className={cn(itemStyle, "data-highlighted:bg-destructive/10 data-highlighted:text-destructive [&_svg]:data-highlighted:text-destructive")}
              onClick={onDelete}
            >
              <Trash2 aria-hidden="true" /> Delete
            </Menu.Item>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}

function RenameDialog({
  conversation,
  onClose,
  onRenamed,
}: {
  conversation: Conversation;
  onClose: () => void;
  onRenamed: (id: string, title: string) => void;
}) {
  const [title, setTitle] = useState(conversation.title);
  const [isBusy, setIsBusy] = useState(false);

  async function save() {
    const clean = title.trim();
    if (!clean || clean === conversation.title) {
      onClose();
      return;
    }
    setIsBusy(true);
    await engine.renameConversation(conversation.id, clean);
    onRenamed(conversation.id, clean.slice(0, 80));
    notify.success("Conversation renamed");
    onClose();
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !isBusy && onClose()} title="Rename conversation">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
        className="space-y-4"
      >
        <Input
          autoFocus
          aria-label="Conversation name"
          value={title}
          maxLength={80}
          onChange={(event) => setTitle(event.target.value)}
          onFocus={(event) => event.target.select()}
          className="h-11 rounded-xl bg-background/40 text-base md:text-[15px]"
        />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" className="h-10 px-4" onClick={onClose} disabled={isBusy}>
            Cancel
          </Button>
          <Button type="submit" className="h-10 px-4" disabled={isBusy || !title.trim()}>
            {isBusy ? "Saving…" : "Save"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
