"use client";

import { useId, useState } from "react";
import { ArrowUp, Paperclip, Square, X } from "lucide-react";
import { AddMenu } from "@/components/atom/add-menu";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { usesMocks } from "@/lib/engine";
import { usePreferences } from "@/lib/preferences";
import { cn } from "@/lib/utils";

export function Composer({
  formRef,
  textareaRef,
  draft,
  onDraftChange,
  replying,
  isCentred,
  onSend,
  onStop,
}: {
  formRef: React.Ref<HTMLFormElement>;
  textareaRef: React.RefObject<HTMLTextAreaElement | null>;
  draft: string;
  onDraftChange: (draft: string) => void;
  replying: boolean;
  /** In an empty chat it sits in the middle instead of at the bottom. */
  isCentred: boolean;
  onSend: (text: string, fileNames: string[]) => void;
  onStop: () => void;
}) {
  const noteId = useId();
  const [files, setFiles] = useState<File[]>([]);
  const { sendWith } = usePreferences();
  const text = draft.trim();

  function submit() {
    if (!text || replying) return;
    onSend(
      text,
      files.map((file) => file.name),
    );
    onDraftChange("");
    setFiles([]);
  }

  let placeholder = "Message ATOM";
  let note = !usesMocks
    ? "ATOM can make mistakes. Check what matters."
    : "This is a preview. Replies are pretend, and chats are saved only in this browser.";
  if (files.length > 0) {
    placeholder = "What should ATOM do with this?";
    note = "This is a preview. Your files stay on your device, and ATOM can't read them yet.";
  }

  return (
    <form
      ref={formRef}
      className={cn("relative w-full shrink-0 px-4 py-3 lg:px-6", !isCentred && "border-t edge-fade-x")}
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <div className="mx-auto max-w-2xl">
        <div className="glass-panel rounded-2xl p-1 transition-[border-color,box-shadow] duration-300 has-[textarea:focus]:border-ring has-[textarea:focus]:ring-3 has-[textarea:focus]:ring-ring/25">
          {files.length > 0 && (
            <ul aria-label="Files to send" className="flex flex-wrap gap-1.5 p-1.5">
              {files.map((file, index) => (
                <li
                  key={`${file.name}-${index}`}
                  className="flex max-w-full animate-in items-center gap-2 rounded-lg bg-foreground/8 pl-3 text-sm duration-300 fade-in zoom-in-95 motion-reduce:animate-none"
                >
                  <Paperclip aria-hidden="true" className="size-3.5 shrink-0 text-primary" />
                  <span className="max-w-48 truncate">{file.name}</span>
                  <Button
                    type="button"
                    variant="ghost"
                    aria-label={`Remove ${file.name}`}
                    className="size-11 text-muted-foreground lg:size-8"
                    onClick={() => setFiles(files.filter((other) => other !== file))}
                  >
                    <X aria-hidden="true" />
                  </Button>
                </li>
              ))}
            </ul>
          )}
          <div className="flex items-end gap-1">
            <AddMenu
              messageBox={textareaRef}
              onAddFiles={(added) => setFiles((current) => [...current, ...added])}
              onStartMessage={(start) => onDraftChange(text ? `${text}\n${start}` : start)}
            />
            <Textarea
              ref={textareaRef}
              aria-label="Message ATOM"
              aria-describedby={noteId}
              placeholder={placeholder}
              rows={1}
              value={draft}
              onChange={(event) => onDraftChange(event.target.value)}
              onKeyDown={(event) => {
                if (event.nativeEvent.isComposing) return;
                // How Enter behaves follows the "Send with" preference. The other
                // combination always adds a new line.
                const sendNow =
                  event.key === "Enter" &&
                  (sendWith === "enter" ? !event.shiftKey : event.metaKey || event.ctrlKey);
                if (sendNow) {
                  event.preventDefault();
                  submit();
                }
              }}
              className="max-h-40 min-h-11 resize-none border-0 bg-transparent px-1 py-2.5 focus-visible:ring-0 dark:bg-transparent"
            />
            {replying ? (
              <Button
                key="stop"
                type="button"
                variant="outline"
                aria-label="Stop reply"
                className="size-11 shrink-0 rounded-xl"
                onClick={onStop}
              >
                <Square aria-hidden="true" />
              </Button>
            ) : (
              <Button
                key="send"
                type="submit"
                disabled={!text}
                aria-label="Send message"
                className="size-11 shrink-0 rounded-xl disabled:bg-muted disabled:text-muted-foreground disabled:opacity-100"
              >
                <ArrowUp aria-hidden="true" />
              </Button>
            )}
          </div>
        </div>
        <p id={noteId} className={cn("mt-2 text-xs text-muted-foreground", isCentred && "text-center")}>
          {note}
        </p>
      </div>
    </form>
  );
}
