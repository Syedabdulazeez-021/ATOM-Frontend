import type {
  ConversationDetail,
  Correction,
  Conversation,
  FindingChoice,
  MessageRequest,
  Task,
} from "@atom/contracts";
import { getSupabase } from "@/lib/supabase/client";

/** Empty means this website's own address, where the pretend engine's routes live. */
const ENGINE_URL = process.env.NEXT_PUBLIC_ENGINE_URL ?? "";

async function request(path: string, init: RequestInit = {}): Promise<Response> {
  const session = await getSupabase()?.auth.getSession();
  const token = session?.data.session?.access_token;
  const headers = new Headers(init.headers);
  if (init.body) headers.set("Content-Type", "application/json");
  // Tells the engine who is asking. There is no token until real sign-in is on.
  if (token) headers.set("Authorization", `Bearer ${token}`);
  return fetch(`${ENGINE_URL}${path}`, { ...init, headers });
}

async function requestOk(path: string, init?: RequestInit): Promise<Response> {
  const response = await request(path, init);
  if (!response.ok) throw new Error(`The engine answered ${response.status} for ${path}`);
  return response;
}

function post(path: string, body: unknown = {}, signal?: AbortSignal): Promise<Response> {
  return requestOk(path, { method: "POST", body: JSON.stringify(body), signal });
}

const part = encodeURIComponent;

export async function getConversations(): Promise<Conversation[]> {
  return (await requestOk("/api/conversations")).json();
}

export async function getConversation(id: string): Promise<ConversationDetail | null> {
  const response = await request(`/api/conversations/${part(id)}`);
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`The engine answered ${response.status}`);
  return response.json();
}

export async function postConversation(
  start: Pick<Conversation, "id" | "title">,
): Promise<Conversation> {
  return (await post("/api/conversations", start)).json();
}

export async function patchConversationTitle(id: string, title: string): Promise<void> {
  await requestOk(`/api/conversations/${part(id)}`, {
    method: "PATCH",
    body: JSON.stringify({ title }),
  });
}

export async function deleteConversation(id: string): Promise<void> {
  await requestOk(`/api/conversations/${part(id)}`, { method: "DELETE" });
}

export async function postMessage(
  conversationId: string,
  message: MessageRequest & { scene?: string },
  onChunk: (chunk: string) => void,
  signal: AbortSignal,
): Promise<void> {
  const response = await post(`/api/conversations/${part(conversationId)}/messages`, message, signal);
  if (!response.body) throw new Error("The engine sent no reply");

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let isEmpty = true;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    isEmpty = false;
    onChunk(decoder.decode(value, { stream: true }));
  }
  if (isEmpty) throw new Error("The engine sent an empty reply");
}

export async function postPlanApproval(planId: string, tasks: Task[]): Promise<void> {
  await post(`/api/plans/${part(planId)}/approve`, { tasks });
}

export async function postPlanCancellation(planId: string): Promise<void> {
  await post(`/api/plans/${part(planId)}/cancel`);
}

export async function postCorrection(conversationId: string, correction: Correction): Promise<void> {
  await post(`/api/understanding/${part(conversationId)}/correct`, correction);
}

export async function postFindingChoice(findingId: string, choice: FindingChoice): Promise<void> {
  await post(`/api/findings/${part(findingId)}/respond`, { choice });
}
