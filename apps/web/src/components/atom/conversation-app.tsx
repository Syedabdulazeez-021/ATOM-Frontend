"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import type { Conversation } from "@atom/contracts";
import { ConversationSidebar } from "@/components/atom/conversation-sidebar";
import { SpaceScene } from "@/components/atom/space-scene";
import { ConversationView } from "@/components/atom/conversation-view";
import { engine } from "@/lib/engine";
import { createId } from "@/lib/id";
import { conversationPath, NEW_CONVERSATION_PATH } from "@/lib/paths";

const TITLE_LENGTH = 48;

/**
 * The whole chat screen. It stays put while the address changes, so a new chat
 * can get its own address in the middle of ATOM's first reply.
 */
export function ConversationApp() {
  const path = usePathname();
  const isNew = path === NEW_CONVERSATION_PATH;
  const { conversations, hasFailed, reload, add, rename, remove } = useConversations();

  /** The chat that was opened as "new". It gets an id with its first message. */
  const [draft, setDraft] = useState<{ number: number; id: string | null }>({ number: 0, id: null });
  const [lastPath, setLastPath] = useState(path);
  if (path !== lastPath) {
    setLastPath(path);
    // Back on "new" after that: start with an empty one.
    if (isNew && draft.id) startAgain();
  }

  function startAgain() {
    setDraft({ number: draft.number + 1, id: null });
  }

  const openId = isNew ? draft.id : decodeURIComponent(path.split("/")[2] ?? "");
  const isDraft = openId === draft.id;
  const title = conversations?.find(({ id }) => id === openId)?.title;

  useEffect(() => {
    document.title = `${title ?? (isNew ? "New conversation" : "Conversation")} | ATOM`;
  }, [title, isNew, path]);

  async function create(firstMessage: string): Promise<string> {
    const line = firstMessage.trim().replace(/\s+/g, " ");
    const conversation = await engine.createConversation({
      id: createId(),
      // Cut between words, unless the first word alone is too long.
      title:
        line.length > TITLE_LENGTH
          ? `${line.slice(0, TITLE_LENGTH + 1).replace(/\s+\S*$/, "").slice(0, TITLE_LENGTH)}…`
          : line,
    });
    add(conversation);
    setDraft((current) => ({ ...current, id: conversation.id }));
    // The user may have opened another chat in the meantime.
    if (window.location.pathname === NEW_CONVERSATION_PATH) {
      window.history.replaceState(null, "", conversationPath(conversation.id));
    }
    return conversation.id;
  }

  return (
    <main className="flex flex-1 flex-col lg:grid lg:h-dvh lg:flex-none lg:overflow-hidden lg:grid-cols-[15rem_minmax(0,1fr)_22rem] lg:grid-rows-[minmax(0,1fr)]">
      <SpaceScene />
      <ConversationSidebar
        conversations={conversations}
        hasFailed={hasFailed}
        onRetry={reload}
        activeId={openId}
        onNew={startAgain}
        onRenamed={rename}
        onDeleted={(id) => {
          remove(id);
          if (id === openId) window.history.replaceState(null, "", NEW_CONVERSATION_PATH);
        }}
      />
      <ConversationView
        key={isDraft ? `draft-${draft.number}` : openId}
        conversationId={openId}
        title={title}
        onCreate={create}
      />
    </main>
  );
}

/** Every saved conversation. Null while they load. */
function useConversations() {
  const [conversations, setConversations] = useState<Conversation[] | null>(null);
  const [hasFailed, setHasFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let isCurrent = true;
    engine.listConversations().then(
      (list) => isCurrent && setConversations(list),
      () => isCurrent && setHasFailed(true),
    );
    return () => {
      isCurrent = false;
    };
  }, [attempt]);

  return {
    conversations,
    hasFailed,
    reload: () => {
      setHasFailed(false);
      setAttempt(attempt + 1);
    },
    add: (conversation: Conversation) =>
      setConversations((current) => [conversation, ...(current ?? [])]),
    rename: (id: string, title: string) =>
      setConversations((current) => current?.map((c) => (c.id === id ? { ...c, title } : c)) ?? null),
    remove: (id: string) => setConversations((current) => current?.filter((c) => c.id !== id) ?? null),
  };
}
