/**
 * PRETEND database: every conversation is saved in this browser. The real
 * engine will save them in Supabase instead.
 */
import type { ConversationDetail } from "@atom/contracts";
import type { Script } from "./director";

/** A conversation, plus the part of its story that is still to come. */
export type SavedChat = {
  detail: ConversationDetail;
  script: Script;
  /** Which pretend plan a new conversation uses. */
  template: string | null;
};

/** Change the number when the saved shape changes, so old data is left alone. */
const PREFIX = "atom-chat-v1:";

/** Also works when the browser blocks or runs out of storage, until a refresh. */
const memory = new Map<string, SavedChat>();

export function readChat(id: string): SavedChat | null {
  const known = memory.get(id);
  if (known) return known;
  try {
    const text = localStorage.getItem(PREFIX + id);
    if (!text) return null;
    const chat = JSON.parse(text) as SavedChat;
    memory.set(id, chat);
    return chat;
  } catch {
    return null;
  }
}

export function writeChat(chat: SavedChat) {
  const { id } = chat.detail.conversation;
  memory.set(id, chat);
  try {
    localStorage.setItem(PREFIX + id, JSON.stringify(chat));
  } catch {
    // Still in memory, so the chat goes on.
  }
}

export function removeChat(id: string) {
  memory.delete(id);
  try {
    localStorage.removeItem(PREFIX + id);
  } catch {
    // Then nothing was saved.
  }
}

export function savedChatIds(): string[] {
  const ids = new Set(memory.keys());
  try {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith(PREFIX)) ids.add(key.slice(PREFIX.length));
    }
  } catch {
    // Then only the ones in memory.
  }
  return [...ids];
}
