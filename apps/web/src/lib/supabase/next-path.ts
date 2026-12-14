import { NEW_CONVERSATION_PATH } from "@/lib/paths";

/**
 * Where to go after signing in. Only a page of this website, so a link made by
 * someone else can't send the user to another site.
 */
export function safeNextPath(next: string | null | undefined): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) {
    return NEW_CONVERSATION_PATH;
  }
  return next;
}
