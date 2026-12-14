import { useEffect, useRef, useState } from "react";
import type { Message, MessageRequest } from "@atom/contracts";
import { engine } from "@/lib/engine";
import { createId } from "@/lib/id";

export type Chat = ReturnType<typeof useChat>;

/** The messages of one conversation, and ATOM's reply while it streams in. */
export function useChat({
  saved,
  getConversationId,
}: {
  saved: Message[];
  /** Creates the conversation first if this is its first message. */
  getConversationId: (text: string) => Promise<string>;
}) {
  const [messages, setMessages] = useState(saved);
  const [replying, setReplying] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);
  const controller = useRef<AbortController | null>(null);
  const lastRequest = useRef<MessageRequest | null>(null);

  // Stop the reply when the user leaves the page.
  useEffect(() => () => controller.current?.abort(), []);

  function addMessage(message: Omit<Message, "conversation_id" | "created_at">) {
    const created_at = new Date().toISOString();
    setMessages((current) => [...current, { ...message, conversation_id: "", created_at }]);
  }

  function send(
    text: string,
    { fileNames = [], answersTaskId }: { fileNames?: string[]; answersTaskId?: string } = {},
  ) {
    const id = createId();
    addMessage({ id, role: "user", text, file_names: fileNames });
    void getReply({ id, text, file_names: fileNames, answers_task_id: answersTaskId });
  }

  async function getReply(request: MessageRequest) {
    const id = createId();
    const abort = new AbortController();
    controller.current = abort;
    lastRequest.current = request;
    setHasFailed(false);
    setReplying(true);
    addMessage({ id, role: "atom", text: "" });

    const onChunk = (chunk: string) =>
      setMessages((current) =>
        current.map((message) =>
          message.id === id ? { ...message, text: message.text + chunk } : message,
        ),
      );
    try {
      const conversationId = await getConversationId(request.text);
      await engine.sendMessage(conversationId, request, onChunk, abort.signal);
    } catch {
      if (!abort.signal.aborted) {
        // Drop the half-finished reply. "Try again" asks for a whole new one.
        setMessages((current) => current.filter((message) => message.id !== id));
        setHasFailed(true);
      }
    }

    // Stopped before the first word: leave no empty bubble behind.
    setMessages((current) => current.filter((message) => message.id !== id || message.text !== ""));
    setReplying(false);
  }

  const last = messages.at(-1);
  // Also true after a refresh in the middle of a reply.
  const isUnanswered = !replying && last?.role === "user";

  function retry() {
    if (!last) return;
    const { id, text, file_names } = last;
    const known = lastRequest.current;
    void getReply(known?.id === id ? known : { id, text, file_names });
  }

  return {
    messages,
    replying,
    problem: !isUnanswered ? null : hasFailed ? ("failed" as const) : ("unanswered" as const),
    send,
    retry,
    stop: () => controller.current?.abort(),
  };
}
