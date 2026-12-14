"use client";

import { useId, useState } from "react";
import { ArrowUp, LoaderCircle, Mic, Paperclip, Square, X } from "lucide-react";
import { AddMenu } from "@/components/atom/add-menu";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { usesMocks } from "@/lib/engine";
import { useDictation } from "@/lib/use-dictation";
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
  const voice = useDictation((heard) => {
    // Add it after whatever is in the box by now.
    const typed = textareaRef.current?.value.trim();
    onDraftChange([typed, heard].filter(Boolean).join(" "));
  });
  const isListening = voice.status === "listening";
  const isWriting = voice.status === "writing";
  const text = draft.trim();

  function toggleVoice() {
    if (voice.status === "idle") void voice.start();
    else voice.stop();
    textareaRef.current?.focus();
  }

  function submit() {
    if (!text || replying) return;
    voice.cancel();
    onSend(
      text,
      files.map((file) => file.name),
    );
    onDraftChange("");
    setFiles([]);
  }

  let placeholder = "Message ATOM";
  let note = !usesMocks ? "ATOM can make mistakes. Check what matters." : "This is a preview. Replies are pretend, and chats are saved only in this browser.";
  if (files.length > 0) {
    placeholder = "What should ATOM do with this?";
    note = "This is a preview. Your files stay on your device, and ATOM can't read them yet.";
  }
  if (voice.status === "starting") {
    note = "Waiting for the microphone. Choose Allow if your browser asks.";
  }
  if (isListening) {
    placeholder = "Listening…";
    note = "Press the button again when you're done. Your voice stays on this device.";
  }
  if (isWriting) {
    placeholder = "Writing down your words…";
    note = "Turning your voice into text on this device.";
  }

  return (
    <form
      ref={formRef}
      className={cn(
        "relative w-full shrink-0 px-4 py-3 lg:px-6",
        !isCentred && "border-t edge-fade-x",
      )}
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <div className="mx-auto max-w-2xl">
        <div className="rounded-2xl border border-input bg-card/60 p-1 transition-[border-color,box-shadow] duration-300 has-[textarea:focus]:border-ring has-[textarea:focus]:ring-3 has-[textarea:focus]:ring-ring/30">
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
                if (event.key === "Escape") voice.stop();
                // Enter sends, Shift+Enter adds a line. isComposing covers typing
                // in languages where Enter picks a word.
                if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                  event.preventDefault();
                  submit();
                }
              }}
              className="max-h-40 min-h-11 resize-none border-0 bg-transparent px-1 py-2.5 focus-visible:ring-0 dark:bg-transparent"
            />
            <Button
              type="button"
              variant="ghost"
              aria-label={isListening ? "Stop listening" : "Speak your message"}
              disabled={isWriting}
              className={cn(
                "size-11 shrink-0 rounded-xl text-muted-foreground transition-colors duration-300 hover:text-foreground",
                isListening &&
                  "bg-primary/15 text-primary shadow-[0_0_18px_-2px_var(--primary)] hover:bg-primary/25 hover:text-primary",
              )}
              onClick={toggleVoice}
            >
              {isListening ? (
                <SoundBars level={voice.level} />
              ) : isWriting ? (
                <LoaderCircle aria-hidden="true" className="motion-safe:animate-spin" />
              ) : (
                <Mic aria-hidden="true" />
              )}
            </Button>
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
        {voice.download !== null && (
          <label className="mt-3 block text-sm text-muted-foreground">
            Downloading the voice model, one time only: {voice.download}%
            <progress
              max={100}
              value={voice.download}
              className="mt-1.5 block h-1 w-full appearance-none overflow-hidden rounded-full bg-foreground/10 [&::-moz-progress-bar]:bg-primary [&::-webkit-progress-bar]:bg-transparent [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:bg-primary"
            />
          </label>
        )}
        {voice.problem && (
          <p role="alert" className={cn("mt-2 text-sm text-primary", isCentred && "text-center")}>
            {voice.problem}
          </p>
        )}
        <p id={noteId} className={cn("mt-2 text-xs text-muted-foreground", isCentred && "text-center")}>
          {note}
        </p>
      </div>
    </form>
  );
}

const barHeights = [0.6, 1, 0.8, 0.5];

/** Bars that grow with your voice, so you can see the microphone hears you. */
function SoundBars({ level }: { level: number }) {
  return (
    <span aria-hidden="true" className="flex h-5 items-center gap-0.5">
      {barHeights.map((height) => (
        <span
          key={height}
          className="h-full w-0.5 rounded-full bg-current transition-transform duration-100 motion-reduce:transition-none"
          style={{ transform: `scaleY(${0.2 + 0.8 * height * level})` }}
        />
      ))}
    </span>
  );
}
