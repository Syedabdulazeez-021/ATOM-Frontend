/**
 * The one place that picks the account service. Only the pretend one exists:
 * the real sign-in provider is still an open team decision. Add its file next
 * to `mock-auth.ts` and choose it here.
 */
import { mockAuth } from "./mock-auth";
import type { AuthService } from "./types";

export const auth: AuthService = mockAuth;
export * from "./types";
