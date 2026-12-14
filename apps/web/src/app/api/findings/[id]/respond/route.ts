/** MOCK: POST /api/findings/:id/respond with { choice }. */
import { z } from "zod";
import { readBody } from "@/mocks/routes";

const body = z.object({ choice: z.enum(["used", "dismissed"]) });

export async function POST(request: Request) {
  return (await readBody(request, body)).problem ?? new Response(null, { status: 204 });
}
