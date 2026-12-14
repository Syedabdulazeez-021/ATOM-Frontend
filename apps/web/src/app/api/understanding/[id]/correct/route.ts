/** MOCK: POST /api/understanding/:id/correct with a Correction. :id is the conversation. */
import { z } from "zod";
import { readBody } from "@/mocks/routes";

const body = z.discriminatedUnion("item", [
  z.object({ item: z.literal("goal"), text: z.string().trim().min(1) }),
  z.object({ item: z.enum(["decision", "open_question"]), from: z.string(), text: z.string() }),
  z.object({
    item: z.literal("assumption"),
    id: z.string(),
    text: z.string().trim().min(1),
    status: z.enum(["assumed", "confirmed", "rejected"]),
  }),
]);

export async function POST(request: Request) {
  return (await readBody(request, body)).problem ?? new Response(null, { status: 204 });
}
