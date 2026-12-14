/** PRETEND replies, sent by the pretend messages route. */
import { getSample } from ".";

/** What the reply should react to. The real engine works this out by itself. */
export type Scene = "plan" | "change" | "waiting" | "answer" | "other";

const replies: Record<Scene, string> = {
  plan: "Good goal. I split it into small tasks, and I'll show you the plan below. Change anything you like. I'll start when you approve it.",
  change:
    "Got it, that changes things. I'm checking what we can keep, what needs to change and what I should stop.",
  waiting: "Thanks, I've noted that. The plan is still waiting for you. Approve it and I'll start.",
  answer: "Thanks, that's what I needed. I'll go on with that task now.",
  other: "Thanks, I've noted that. I'll use it in the rest of the work.",
};

const greeting = "Hi! Tell me what you're working on, and I'll split it into smaller tasks.";

export function isGreeting(text: string): boolean {
  return /^\s*(hi|hello|hey)\b[\s!.,]*(atom|there)?[\s!.]*$/i.test(text);
}

export function pickReply(conversationId: string, text: string, scene: Scene): string {
  if (isGreeting(text)) return greeting;
  return (scene === "other" && getSample(conversationId)?.reply) || replies[scene];
}

/** Sends the reply one word at a time, the way a real AI reply arrives. */
export function streamWords(reply: string): ReadableStream<Uint8Array> {
  const words = reply.split(/(?<=\s)(?=\S)/);
  const encoder = new TextEncoder();
  let next = 0;

  return new ReadableStream(
    {
      async pull(controller) {
        await new Promise((resolve) => setTimeout(resolve, next === 0 ? 600 : 45));
        controller.enqueue(encoder.encode(words[next++]));
        if (next === words.length) controller.close();
      },
    },
    // Make each word only when it is needed, so stopping early stops the work.
    { highWaterMark: 0 },
  );
}
