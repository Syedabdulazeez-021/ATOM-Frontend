/**
 * What the app needs from an account service. Only a pretend version exists
 * (`mock-auth.ts`). The team hasn't picked the real sign-in provider yet; when
 * it has, write one more file that does the same things and choose it in
 * `index.ts`. Nothing else in the app has to change.
 */

export type Account = {
  id: string;
  name: string;
  email: string;
  isEmailVerified: boolean;
  created_at: string;
};

export type AuthProblem =
  | "invalid-email"
  | "weak-password"
  | "email-taken"
  | "wrong-credentials"
  | "not-verified"
  | "wrong-code"
  | "code-expired"
  | "no-account"
  | "too-many-tries"
  | "not-signed-in"
  | "network";

export type AuthResult<T = void> =
  | { ok: true; value: T }
  | { ok: false; problem: AuthProblem; message: string };

/**
 * In the pretend version, emails are never sent. Instead the "email" comes
 * back here, so the page can show it clearly marked as a demo.
 */
export type DemoEmail = { kind: "code" | "reset" | "recovery"; code: string };

export interface AuthService {
  /** True for the pretend version, so pages can say so. */
  readonly isDemo: boolean;
  currentAccount(): Promise<Account | null>;
  /** Without a name, one is made from the part of the email before the @. */
  signUp(input: { name?: string; email: string; password: string }): Promise<AuthResult<{ account: Account; demoEmail?: DemoEmail }>>;
  signIn(input: { email: string; password: string }): Promise<AuthResult<Account>>;
  /** For sign-in by emailed link, where there is no password. */
  signInWithoutPassword(email: string): Promise<AuthResult<Account>>;
  sendVerificationCode(email: string): Promise<AuthResult<{ demoEmail?: DemoEmail }>>;
  verifyEmail(email: string, code: string): Promise<AuthResult<Account>>;
  requestPasswordReset(email: string): Promise<AuthResult<{ demoEmail?: DemoEmail }>>;
  resetPassword(input: { email: string; code: string; password: string }): Promise<AuthResult>;
  /** For people who can't get into their email: a saved recovery code. */
  recoverAccount(input: { email: string; recoveryCode: string; password: string }): Promise<AuthResult>;
  /** New one-time recovery codes. The old ones stop working. */
  createRecoveryCodes(): Promise<AuthResult<string[]>>;
  updateProfile(input: { name: string }): Promise<AuthResult<Account>>;
  changeEmail(input: { email: string; password: string }): Promise<AuthResult<{ account: Account; demoEmail?: DemoEmail }>>;
  changePassword(input: { current: string; next: string }): Promise<AuthResult>;
  deleteAccount(password: string): Promise<AuthResult>;
  signOut(): Promise<void>;
}

export const PASSWORD_MIN = 8;

/** Plain-language checks, shared by every form. Null when fine. */
export function emailProblem(email: string): string | null {
  if (!email.trim()) return "Enter your email.";
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
    ? null
    : "That doesn't look like an email address. Check it and try again.";
}

export function passwordProblem(password: string): string | null {
  if (password.length < PASSWORD_MIN) return `Use at least ${PASSWORD_MIN} characters.`;
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) return "Use letters and at least one number.";
  return null;
}

/** 0 to 4, for the strength bar. */
export function passwordStrength(password: string): number {
  let score = 0;
  if (password.length >= PASSWORD_MIN) score++;
  if (password.length >= 12) score++;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score++;
  if (/\d/.test(password) && /[^A-Za-z0-9]/.test(password)) score++;
  return score;
}
