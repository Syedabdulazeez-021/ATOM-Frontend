/** MOCK: POST /api/plans/:id/approve with { tasks }, as the user left them. */
import { z } from "zod";
import { readBody } from "@/mocks/routes";

const body = z.object({
  tasks: z
    .array(z.object({ id: z.string(), title: z.string().trim().min(1), depends_on: z.array(z.string()) }))
    .min(1),
});

export async function POST(request: Request) {
  return (await readBody(request, body)).problem ?? new Response(null, { status: 204 });
}
