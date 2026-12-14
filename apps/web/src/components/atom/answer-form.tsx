"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

/** Answers a task's question right where it is asked. It also shows up in the chat. */
export function AnswerForm({
  canSend,
  onSend,
}: {
  canSend: boolean;
  onSend: (text: string) => void;
}) {
  const [draft, setDraft] = useState("");
  const text = draft.trim();

  return (
    <form
      className="mt-2 flex gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        if (!text || !canSend) return;
        onSend(text);
        setDraft("");
      }}
    >
      <Input
        aria-label="Your answer"
        placeholder="Your answer"
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        className="h-11 lg:h-9"
      />
      <Button type="submit" className="h-11 lg:h-9" disabled={!text || !canSend}>
        Send
      </Button>
    </form>
  );
}
