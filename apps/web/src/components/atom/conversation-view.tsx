"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import type { ConversationDetail } from "@atom/contracts";
import { ChatPanel } from "@/components/atom/chat-panel";
import { DemoControls } from "@/components/atom/demo-controls";
import { DetailsPanel } from "@/components/atom/details-panel";
import { Button, buttonVariants } from "@/components/ui/button";
import { engine, usesMocks } from "@/lib/engine";
import { useConversationEvents } from "@/lib/events/use-conversation-events";
import { NEW_CONVERSATION_PATH } from "@/lib/paths";
import { flare, prefersLessMotion, setWorking } from "@/lib/space";
import { useChat } from "@/lib/use-chat";
import { cn } from "@/lib/utils";

const showDemoControls = process.env.NODE_ENV === "development" && usesMocks;

const emptyConversation: ConversationDetail = {
  conversation: { id: "", user_id: "", title: "New conversation", created_at: "" },
  messages: [],
  understanding: null,
  tasks: [],
  findings: [],
  history: [],
};

type Loading =
  | { status: "loading" | "missing" | "failed" }
  | { status: "ready"; detail: ConversationDetail };

type Props = {
  /** Null until a new conversation gets its first message. */
  conversationId: string | null;
  title: string | undefined;
  /** Saves a new conversation, and gives back its id. */
  onCreate: (firstMessage: string) => Promise<string>;
};

/** Opens one conversation: its chat and ATOM's work, as they were left. */
export function ConversationView({ conversationId, title, onCreate }: Props) {
  const [loading, setLoading] = useState<Loading>(
    conversationId ? { status: "loading" } : { status: "ready", detail: emptyConversation },
  );
  // Counts up to make React start over.
  const [run, setRun] = useState(0);

  const isLoading = loading.status === "loading";
  useEffect(() => {
    if (!isLoading || !conversationId) return;
    let isCurrent = true;
    engine.loadConversation(conversationId).then(
      (detail) =>
        isCurrent && setLoading(detail ? { status: "ready", detail } : { status: "missing" }),
      () => isCurrent && setLoading({ status: "failed" }),
    );
    return () => {
      isCurrent = false;
    };
  }, [isLoading, conversationId]);

  function openAgain() {
    setLoading({ status: "loading" });
    setRun(run + 1);
  }

  if (loading.status === "ready") {
    return (
      <OpenConversation
        key={run}
        detail={loading.detail}
        conversationId={conversationId}
        title={title ?? loading.detail.conversation.title}
        onCreate={onCreate}
        onOpenAgain={openAgain}
      />
    );
  }
  if (isLoading) return <Skeleton />;
  return loading.status === "failed" ? (
    <Problem
      title="This conversation didn't open"
      text="ATOM can't be reached right now. Check your connection and try again."
    >
      <Button className="h-11 px-5 text-base" onClick={openAgain}>
        Try again
      </Button>
    </Problem>
  ) : (
    <Problem
      title="This conversation doesn't exist"
      text="The link may be wrong, or the conversation was saved on another device."
    >
      <Link href={NEW_CONVERSATION_PATH} className={cn(buttonVariants(), "h-11 px-5 text-base")}>
        Start a new conversation
      </Link>
    </Problem>
  );
}

function OpenConversation({
  detail,
  conversationId,
  title,
  onCreate,
  onOpenAgain,
}: Props & { detail: ConversationDetail; title: string; onOpenAgain: () => void }) {
  const detailsId = useId();
  const { state, isConnected } = useConversationEvents(detail, conversationId);
  const chat = useChat({
    saved: detail.messages,
    getConversationId: async (text) => conversationId ?? onCreate(text),
  });

  // While tasks run, the black hole is busier.
  const isWorking = state.tasks.some((task) => task.status === "running");
  useEffect(() => {
    setWorking(isWorking);
    return () => setWorking(false);
  }, [isWorking]);

  return (
    <>
      <FindingStar count={state.findings.length} />
      <ChatPanel
        conversationId={conversationId}
        title={title}
        chat={chat}
        state={state}
        detailsId={detailsId}
      />
      <DetailsPanel
        id={detailsId}
        conversationId={conversationId}
        state={state}
        isConnected={isConnected}
        canAnswer={!chat.replying}
        onAnswer={(answersTaskId, text) => chat.send(text, { answersTaskId })}
      >
        {showDemoControls && conversationId && (
          <DemoControls conversationId={conversationId} onRestart={onOpenAgain} />
        )}
      </DetailsPanel>
    </>
  );
}

/** Takes the place of the chat and the work while they load. */
function Skeleton() {
  return (
    <div
      role="status"
      className="contents [&>div]:animate-in [&>div]:delay-400 [&>div]:duration-300 [&>div]:fill-mode-both [&>div]:fade-in"
    >
      <span className="sr-only">Opening conversation</span>
      {["w-full max-w-2xl mx-auto", "w-full"].map((width, index) => (
        <div key={width} aria-hidden="true" className={cn("p-6", index === 1 && "bg-sidebar")}>
          <div className={cn("space-y-4 motion-safe:animate-pulse", width)}>
            {["w-2/5", "w-full", "w-4/5", "w-3/5"].map((line) => (
              <div key={line} className={cn("h-5 rounded-md bg-foreground/8", line)} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function Problem({
  title,
  text,
  children,
}: {
  title: string;
  text: string;
  children: React.ReactNode;
}) {
  return (
    <section
      role="alert"
      className="flex flex-1 flex-col items-center justify-center px-4 py-16 text-center lg:col-span-2"
    >
      <h1 className="text-2xl font-semibold tracking-tight text-balance">{title}</h1>
      <p className="mt-2 mb-8 max-w-sm text-balance text-muted-foreground">{text}</p>
      {children}
    </section>
  );
}

/** A new finding arrives as a shooting star, and the black hole flares up. */
function FindingStar({ count }: { count: number }) {
  const star = useRef<HTMLDivElement>(null);
  const seen = useRef(count);

  useEffect(() => {
    const isNew = count > seen.current;
    seen.current = count;
    if (!isNew) return;
    flare();
    if (prefersLessMotion()) return;
    star.current?.animate(
      [
        { opacity: 0, transform: "translateX(-60vw)" },
        { opacity: 1, offset: 0.3 },
        { opacity: 0, transform: "translateX(0)" },
      ],
      { duration: 1300, easing: "ease-in" },
    );
  }, [count]);

  return (
    <div aria-hidden="true" className="pointer-events-none fixed top-1/3 right-[8vw] -z-10 rotate-14">
      <div
        ref={star}
        className="h-0.5 w-44 rounded-full bg-linear-to-l from-primary to-transparent opacity-0"
      />
    </div>
  );
}
