import type {
  Conversation,
  ConversationDetail,
  Correction,
  Event,
  FindingChoice,
  MessageRequest,
  Plan,
  Task,
} from "@atom/contracts";

export type Unsubscribe = () => void;

/** Everything the app needs from a backend. The mock and the real engine both do this. */
export type Engine = {
  /** Newest first. */
  listConversations(): Promise<Conversation[]>;
  /** Null when there is no such conversation. */
  loadConversation(id: string): Promise<ConversationDetail | null>;
  createConversation(start: Pick<Conversation, "id" | "title">): Promise<Conversation>;
  /** Streams ATOM's reply. Fails if the reply is cut off halfway. */
  sendMessage(
    conversationId: string,
    message: MessageRequest,
    onChunk: (chunk: string) => void,
    signal: AbortSignal,
  ): Promise<void>;
  approvePlan(plan: Plan, tasks: Task[]): Promise<void>;
  cancelPlan(plan: Plan): Promise<void>;
  correctUnderstanding(conversationId: string, correction: Correction): Promise<void>;
  respondToFinding(
    conversationId: string,
    findingId: string,
    choice: FindingChoice,
  ): Promise<void>;
  subscribeToEvents(
    conversationId: string,
    onEvent: (event: Event) => void,
    onConnectionChange: (isConnected: boolean) => void,
  ): Unsubscribe;
};
