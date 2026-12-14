/**
 * MOCK: POST /api/conversations/:id/messages with a MessageRequest.
 * Answers with ATOM's reply as plain text, sent a word at a time.
 */
import { z } from "zod";
import { pickReply, streamWords } from "@/mocks/replies";
import { readBody } from "@/mocks/routes";

const body = z.object({
  text: z.string().trim().min(1).max(10_000),
  /** Only the pretend engine sends this. */
  scene: z.enum(["plan", "change", "waiting", "answer", "other"]).default("other"),
});

export async function POST(
  request: Request,
  { params }: RouteContext<"/api/conversations/[id]/messages">,
) {
  const { data, problem } = await readBody(request, body);
  if (problem) return problem;
  const { id } = await params;
  return new Response(streamWords(pickReply(id, data.text, data.scene)), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}
