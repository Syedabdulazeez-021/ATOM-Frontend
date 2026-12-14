/**
 * PRETEND engine. It works on its own inside the browser: chats are saved in
 * this browser, replies are ready-made and the work is a script with delays.
 * Only the open conversation moves on. Coming back later carries on.
 */
import type {
  Conversation,
  ConversationDetail,
  Correction,
  Event,
  FindingChoice,
  Message,
  MessageRequest,
  Plan,
  Task,
} from "@atom/contracts";
import * as http from "@/lib/engine/http";
import type { Engine, Unsubscribe } from "@/lib/engine/types";
import { createState, type ConversationState } from "@/lib/events/reducer";
import { createId } from "@/lib/id";
import { getSample, sampleConversation, sampleDetail } from ".";
import {
  approvalScript,
  changeScript,
  correctionChange,
  generalChange,
  isNewDirection,
  type Script,
} from "./director";
import { isGreeting, type Scene } from "./replies";
import { samples } from "./samples";
import { applyPatch, understand, type Step } from "./steps";
import { readChat, removeChat, savedChatIds, writeChat, type SavedChat } from "./storage";
import { firstUnderstanding, pickTemplate, templateScript, templateTasks } from "./templates";

type NewEvent = Event extends infer Each
  ? Each extends Event
    ? Pick<Each, "type" | "payload">
    : never
  : never;

class MockEngine implements Engine {
  isPaused = false;
  private open: { id: string; onEvent: (event: Event) => void } | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;
  /** What the newest message was about, by conversation. Picks the reply. */
  private scenes = new Map<string, Scene>();

  async listConversations(): Promise<Conversation[]> {
    const own = savedChatIds()
      .filter((id) => !getSample(id))
      .flatMap((id) => readChat(id)?.detail.conversation ?? []);
    return [...own, ...samples.map(sampleConversation)].sort((a, b) =>
      b.created_at.localeCompare(a.created_at),
    );
  }

  async loadConversation(id: string): Promise<ConversationDetail | null> {
    return this.find(id)?.detail ?? null;
  }

  async createConversation({ id, title }: Pick<Conversation, "id" | "title">) {
    const conversation = {
      id,
      title,
      user_id: "user-demo",
      created_at: new Date().toISOString(),
    };
    writeChat({
      detail: {
        conversation,
        messages: [],
        understanding: null,
        tasks: [],
        findings: [],
        history: [],
      },
      script: { queue: [], afterAnswer: {} },
      template: null,
    });
    return conversation;
  }

  async renameConversation(id: string, title: string) {
    const clean = title.trim().slice(0, 80);
    if (getSample(id) || !clean) return;
    const chat = readChat(id);
    if (!chat) return;
    writeChat({ ...chat, detail: { ...chat.detail, conversation: { ...chat.detail.conversation, title: clean } } });
  }

  async deleteConversation(id: string) {
    if (getSample(id)) return;
    if (this.open?.id === id) {
      clearTimeout(this.timer);
      this.open = null;
    }
    removeChat(id);
  }

  isExample(id: string) {
    return !!getSample(id);
  }

  async sendMessage(
    id: string,
    message: MessageRequest,
    onChunk: (chunk: string) => void,
    signal: AbortSignal,
  ) {
    // The same message again only asks for a new reply.
    if (!this.get(id).detail.messages.some((known) => known.id === message.id)) {
      this.addMessage(id, {
        id: message.id,
        role: "user",
        text: message.text,
        file_names: message.file_names,
        created_at: new Date().toISOString(),
      });
      this.react(id, message);
    }

    const reply = {
      id: createId(),
      role: "atom" as const,
      text: "",
      created_at: new Date().toISOString(),
    };
    try {
      await http.postMessage(
        id,
        { ...message, scene: this.scenes.get(id) },
        (chunk) => {
          reply.text += chunk;
          onChunk(chunk);
        },
        signal,
      );
    } catch (error) {
      // Stopped on purpose: what was already there stays. Anything else is retried.
      if (signal.aborted && reply.text) this.addMessage(id, reply);
      throw error;
    }
    this.addMessage(id, reply);
  }

  async approvePlan(plan: Plan, tasks: Task[]) {
    await http.postPlanApproval(plan.id, tasks);
    const id = plan.conversation_id;
    const { script, template } = this.get(id);
    const story = template
      ? templateScript(plan.id, template)
      : { queue: getSample(id)?.afterApproval ?? [], afterAnswer: script.afterAnswer };
    this.emit(id, {
      type: "plan.updated",
      payload: { plan: { ...plan, status: "approved" }, tasks },
    });
    this.setScript(id, approvalScript(story, tasks));
  }

  async cancelPlan(plan: Plan) {
    await http.postPlanCancellation(plan.id);
    this.setPlanStatus(plan, "cancelled");
  }

  async correctUnderstanding(id: string, correction: Correction) {
    await http.postCorrection(id, correction);
    const state = this.state(id);
    this.setScript(id, changeScript(state, correctionChange(state, correction), this.get(id).script));
  }

  async respondToFinding(id: string, findingId: string, choice: FindingChoice) {
    await http.postFindingChoice(findingId, choice);
    this.emit(id, { type: "finding.resolved", payload: { finding_id: findingId, choice } });
    const finding = this.state(id).findings.find((item) => item.id === findingId);
    if (choice === "dismissed" || !finding) return;
    this.playStep(
      id,
      understand("Plan updated: you used a finding.", { addDecisions: [finding.summary] }),
    );
  }

  subscribeToEvents(
    id: string,
    onEvent: (event: Event) => void,
    onConnectionChange: (isConnected: boolean) => void,
  ): Unsubscribe {
    const open = { id, onEvent };
    this.open = open;
    onConnectionChange(true);
    this.scheduleNext();

    return () => {
      // A newer subscriber may have taken over already. Leave that one alone.
      if (this.open !== open) return;
      clearTimeout(this.timer);
      this.open = null;
    };
  }

  // The next three are only for the demo controls.

  play() {
    this.isPaused = false;
    this.scheduleNext();
  }

  pause() {
    this.isPaused = true;
    clearTimeout(this.timer);
  }

  /** Puts a sample back to how it was, and empties a chat of your own. */
  restart(id: string) {
    clearTimeout(this.timer);
    this.isPaused = false;
    const { conversation } = this.get(id).detail;
    removeChat(id);
    if (!getSample(id)) void this.createConversation(conversation);
  }

  /** Decides what a new message sets in motion. The real engine reads the chat itself. */
  private react(id: string, { text, answers_task_id }: MessageRequest) {
    const { script } = this.get(id);
    const state = this.state(id);
    const sample = getSample(id);
    const waitingTask = state.tasks.find(
      (task) =>
        task.status === "needs_input" &&
        task.id in script.afterAnswer &&
        (!answers_task_id || task.id === answers_task_id),
    );
    const openPlan = state.plans.findLast(({ plan }) => plan.status === "proposed");
    const isChange = !answers_task_id && isNewDirection(text, sample?.changeWords);

    if (isChange && state.tasks.length > 0) {
      this.scenes.set(id, "change");
      const change = sample?.change?.(text) ?? generalChange(state, text);
      this.setScript(id, changeScript(state, change, script));
    } else if (waitingTask) {
      this.scenes.set(id, "answer");
      const { [waitingTask.id]: steps, ...afterAnswer } = script.afterAnswer;
      this.setScript(id, { queue: [...steps, ...script.queue], afterAnswer });
    } else if (openPlan && (sample || !isChange)) {
      this.scenes.set(id, "waiting");
    } else if (!sample && state.tasks.length === 0 && !isGreeting(text)) {
      this.scenes.set(id, "plan");
      if (openPlan) this.setPlanStatus(openPlan.plan, "superseded");
      this.propose(id, text, (state.understanding?.version ?? 0) + 1);
    } else {
      this.scenes.set(id, "other");
    }
  }

  private propose(id: string, goal: string, version: number) {
    const template = pickTemplate(goal);
    const planId = `plan-${createId().slice(0, 8)}`;
    writeChat({ ...this.get(id), template });
    this.setScript(id, {
      queue: [
        {
          afterMs: 1200,
          type: "understanding.updated",
          payload: {
            understanding: firstUnderstanding(id, template, goal, version),
            change: "ATOM wrote down your goal",
          },
        },
        {
          afterMs: 1800,
          type: "plan.updated",
          payload: {
            plan: {
              id: planId,
              conversation_id: id,
              understanding_version: version,
              status: "proposed",
            },
            tasks: templateTasks(planId, template),
          },
        },
      ],
      afterAnswer: {},
    });
  }

  private setPlanStatus(plan: Plan, status: Plan["status"]) {
    const { plans } = this.state(plan.conversation_id);
    const tasks = plans.find((item) => item.plan.id === plan.id)?.tasks ?? [];
    this.emit(plan.conversation_id, {
      type: "plan.updated",
      payload: { plan: { ...plan, status }, tasks },
    });
  }

  /** The saved chat, or a fresh copy of the sample. */
  private find(id: string): SavedChat | null {
    const sample = getSample(id);
    const fresh = sample && {
      detail: sampleDetail(sample),
      script: { queue: sample.live, afterAnswer: sample.afterAnswer },
      template: null,
    };
    return readChat(id) ?? fresh ?? null;
  }

  private get(id: string): SavedChat {
    const chat = this.find(id);
    if (!chat) throw new Error("This conversation isn't saved in this browser");
    return chat;
  }

  private state(id: string): ConversationState {
    return createState(this.get(id).detail);
  }

  private addMessage(id: string, message: Omit<Message, "conversation_id">) {
    const chat = this.get(id);
    const messages = [...chat.detail.messages, { ...message, conversation_id: id }];
    writeChat({ ...chat, detail: { ...chat.detail, messages } });
  }

  private setScript(id: string, script: Script) {
    writeChat({ ...this.get(id), script });
    if (id === this.open?.id) this.scheduleNext();
  }

  private emit(id: string, newEvent: NewEvent) {
    const chat = this.get(id);
    const event = {
      ...newEvent,
      id: createId(),
      conversation_id: id,
      created_at: new Date().toISOString(),
    } as Event;
    writeChat({ ...chat, detail: { ...chat.detail, history: [...chat.detail.history, event] } });
    if (id === this.open?.id) this.open.onEvent(event);
  }

  private playStep(id: string, step: Step) {
    if (step.type !== "understand") {
      const { type, payload } = step;
      this.emit(id, { type, payload } as NewEvent);
      return;
    }
    const before = this.state(id).understanding;
    if (!before) return;
    this.emit(id, {
      type: "understanding.updated",
      payload: { understanding: applyPatch(before, step.patch), change: step.change },
    });
  }

  private scheduleNext() {
    clearTimeout(this.timer);
    if (!this.open || this.isPaused) return;
    const { id } = this.open;
    const step = this.find(id)?.script.queue[0];
    if (!step) return;

    this.timer = setTimeout(() => {
      const chat = this.get(id);
      writeChat({ ...chat, script: { ...chat.script, queue: chat.script.queue.slice(1) } });
      this.playStep(id, step);
      this.scheduleNext();
    }, step.afterMs);
  }
}

export const mockEngine = new MockEngine();
