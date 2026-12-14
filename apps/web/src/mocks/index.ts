/** PRETEND data, in the shapes the real engine will send. */
import type { Conversation, ConversationDetail, Event } from "@atom/contracts";
import { samples, type Sample } from "./samples";

export function getSample(id: string): Sample | undefined {
  return samples.find((sample) => sample.id === id);
}

export function sampleConversation({ id, title, day }: Sample): Conversation {
  return { id, user_id: "user-demo", title, created_at: `${day}T09:00:00.000Z` };
}

/** A sample the way it looks before anything new has happened. */
export function sampleDetail(sample: Sample): ConversationDetail {
  const { id } = sample;
  const startTime = Date.parse(`${sample.day}T09:00:00Z`);
  const minutesIn = (minutes: number) => new Date(startTime + minutes * 60_000).toISOString();

  return {
    conversation: sampleConversation(sample),
    messages: sample.chat.map(([role, text], index) => ({
      id: `${id}-message-${index + 1}`,
      conversation_id: id,
      role,
      text,
      created_at: minutesIn(index),
    })),
    understanding: sample.understanding,
    tasks: sample.tasks,
    findings: [],
    history: sample.history.map(
      (step, index) =>
        ({
          id: `${id}-history-${index + 1}`,
          conversation_id: id,
          type: step.type,
          payload: "payload" in step ? step.payload : {},
          created_at: minutesIn(10 + index * 4),
        }) as Event,
    ),
  };
}
