/** Shared by the pretend engine's routes. They only check what they are sent. */
import type { z } from "zod";

export async function readBody<Schema extends z.ZodType>(
  request: Request,
  schema: Schema,
): Promise<{ data: z.infer<Schema>; problem: null } | { data: null; problem: Response }> {
  const result = schema.safeParse(await request.json().catch(() => null));
  if (result.success) return { data: result.data, problem: null };
  const error = result.error.issues[0]?.message ?? "Invalid request";
  return { data: null, problem: Response.json({ error }, { status: 400 }) };
}
