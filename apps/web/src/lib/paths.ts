/** The address of an empty chat. Its first message gives it an address of its own. */
export const NEW_CONVERSATION_PATH = "/c/new";

export function conversationPath(id: string): string {
  return `/c/${encodeURIComponent(id)}`;
}
