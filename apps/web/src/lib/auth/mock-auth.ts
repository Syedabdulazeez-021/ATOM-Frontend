/**
 * PRETEND accounts. Everything lives in this browser's storage: no email is
 * sent and no server checks anything. Passwords are hashed before they are
 * stored, only so they never sit there as plain text; this is still not
 * security. Codes that a real service would email come back to the page as a
 * `demoEmail`, which the page shows with a clear "Demo" label.
 */
import { endDemoSession, startDemoSession } from "@/lib/supabase/demo-session";
import { createId } from "@/lib/id";
import {
  emailProblem,
  passwordProblem,
  type Account,
  type AuthProblem,
  type AuthResult,
  type AuthService,
  type DemoEmail,
} from "./types";

type Stored = Account & {
  passwordHash: string | null;
  /** Codes waiting to be used, by what they are for. */
  codes: Partial<Record<DemoEmail["kind"], { code: string; expires: number }>>;
  recoveryHashes: string[];
  failedTries: number;
  lockedUntil: number;
};

const ACCOUNTS_KEY = "atom-demo-accounts-v1";
const CURRENT_KEY = "atom-demo-current-account";
const CODE_MINUTES = 10;
const MAX_TRIES = 5;
const LOCK_SECONDS = 30;

function load(): Record<string, Stored> {
  try {
    return JSON.parse(localStorage.getItem(ACCOUNTS_KEY) ?? "{}") as Record<string, Stored>;
  } catch {
    return {};
  }
}

function save(accounts: Record<string, Stored>) {
  try {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
  } catch {
    // Storage full or blocked: the demo forgets the change after a refresh.
  }
}

const key = (email: string) => email.trim().toLowerCase();

async function hash(text: string): Promise<string> {
  if (!globalThis.crypto?.subtle) return `plain:${text.length}:${[...text].reverse().join("")}`;
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`atom-demo:${text}`));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Like a network call: a short, slightly random wait. */
const wait = () => new Promise((resolve) => setTimeout(resolve, 450 + Math.random() * 400));

const sixDigits = () => String(Math.floor(100000 + Math.random() * 900000));

function fail<T>(problem: AuthProblem, message: string): AuthResult<T> {
  return { ok: false, problem, message };
}

function publicAccount(stored: Stored): Account {
  const { id, name, email, isEmailVerified, created_at } = stored;
  return { id, name, email, isEmailVerified, created_at };
}

function issue(stored: Stored, kind: DemoEmail["kind"]): DemoEmail {
  const code = sixDigits();
  stored.codes[kind] = { code, expires: Date.now() + CODE_MINUTES * 60_000 };
  return { kind, code };
}

function checkCode(stored: Stored, kind: DemoEmail["kind"], code: string): AuthResult {
  const saved = stored.codes[kind];
  if (!saved) return fail("wrong-code", "That code isn't right. Ask for a new one.");
  if (Date.now() > saved.expires) return fail("code-expired", "That code is too old. Ask for a new one.");
  if (saved.code !== code.replace(/\s/g, "")) return fail("wrong-code", "That code isn't right. Check it and try again.");
  delete stored.codes[kind];
  return { ok: true, value: undefined };
}

function setCurrent(id: string | null) {
  try {
    if (id) localStorage.setItem(CURRENT_KEY, id);
    else localStorage.removeItem(CURRENT_KEY);
  } catch {
    // Nothing to do.
  }
  if (id) startDemoSession();
  else endDemoSession();
}

function findCurrent(accounts: Record<string, Stored>): Stored | null {
  let id: string | null = null;
  try {
    id = localStorage.getItem(CURRENT_KEY);
  } catch {
    return null;
  }
  return Object.values(accounts).find((account) => account.id === id) ?? null;
}

function nameFromEmail(email: string) {
  const part = email.split("@")[0].replace(/[._-]+/g, " ").trim();
  return part ? part.replace(/\b\w/g, (c) => c.toUpperCase()) : "You";
}

export const mockAuth: AuthService = {
  isDemo: true,

  async currentAccount() {
    const accounts = load();
    const current = findCurrent(accounts);
    return current ? publicAccount(current) : null;
  },

  async signUp({ name, email, password }) {
    await wait();
    const emailIssue = emailProblem(email);
    if (emailIssue) return fail("invalid-email", emailIssue);
    const passwordIssue = passwordProblem(password);
    if (passwordIssue) return fail("weak-password", passwordIssue);
    const accounts = load();
    if (accounts[key(email)]) {
      return fail("email-taken", "There's already an account with this email. Sign in instead.");
    }
    const stored: Stored = {
      id: createId(),
      name: name?.trim() || nameFromEmail(email),
      email: email.trim(),
      isEmailVerified: false,
      created_at: new Date().toISOString(),
      passwordHash: await hash(password),
      codes: {},
      recoveryHashes: [],
      failedTries: 0,
      lockedUntil: 0,
    };
    const demoEmail = issue(stored, "code");
    accounts[key(email)] = stored;
    save(accounts);
    return { ok: true, value: { account: publicAccount(stored), demoEmail } };
  },

  async signIn({ email, password }) {
    await wait();
    const accounts = load();
    const stored = accounts[key(email)];
    if (!stored || !stored.passwordHash) {
      return fail("wrong-credentials", "That email and password don't match. Try again, or reset your password.");
    }
    if (Date.now() < stored.lockedUntil) {
      const seconds = Math.ceil((stored.lockedUntil - Date.now()) / 1000);
      return fail("too-many-tries", `Too many tries. Wait ${seconds} seconds, then try again.`);
    }
    if (stored.passwordHash !== (await hash(password))) {
      stored.failedTries += 1;
      if (stored.failedTries >= MAX_TRIES) {
        stored.failedTries = 0;
        stored.lockedUntil = Date.now() + LOCK_SECONDS * 1000;
      }
      save(accounts);
      return fail("wrong-credentials", "That email and password don't match. Try again, or reset your password.");
    }
    stored.failedTries = 0;
    save(accounts);
    if (!stored.isEmailVerified) return fail("not-verified", "Confirm your email first. We can send a new code.");
    setCurrent(stored.id);
    return { ok: true, value: publicAccount(stored) };
  },

  async signInWithoutPassword(email) {
    const accounts = load();
    let stored = accounts[key(email)];
    if (!stored) {
      stored = {
        id: createId(),
        name: nameFromEmail(email),
        email: email.trim(),
        isEmailVerified: true,
        created_at: new Date().toISOString(),
        passwordHash: null,
        codes: {},
        recoveryHashes: [],
        failedTries: 0,
        lockedUntil: 0,
      };
      accounts[key(email)] = stored;
    }
    // Opening the emailed link proves the email is theirs.
    stored.isEmailVerified = true;
    save(accounts);
    setCurrent(stored.id);
    return { ok: true, value: publicAccount(stored) };
  },

  async sendVerificationCode(email) {
    await wait();
    const accounts = load();
    const stored = accounts[key(email)];
    // A real service says the same thing either way, so nobody can find out
    // which emails have accounts.
    if (!stored || stored.isEmailVerified) return { ok: true, value: {} };
    const demoEmail = issue(stored, "code");
    save(accounts);
    return { ok: true, value: { demoEmail } };
  },

  async verifyEmail(email, code) {
    await wait();
    const accounts = load();
    const stored = accounts[key(email)];
    if (!stored) return fail("no-account", "We couldn't find that account. Check the email or sign up.");
    const checked = checkCode(stored, "code", code);
    if (!checked.ok) {
      save(accounts);
      return checked;
    }
    stored.isEmailVerified = true;
    save(accounts);
    setCurrent(stored.id);
    return { ok: true, value: publicAccount(stored) };
  },

  async requestPasswordReset(email) {
    await wait();
    const issueText = emailProblem(email);
    if (issueText) return fail("invalid-email", issueText);
    const accounts = load();
    const stored = accounts[key(email)];
    if (!stored) return { ok: true, value: {} };
    const demoEmail = issue(stored, "reset");
    save(accounts);
    return { ok: true, value: { demoEmail } };
  },

  async resetPassword({ email, code, password }) {
    await wait();
    const passwordIssue = passwordProblem(password);
    if (passwordIssue) return fail("weak-password", passwordIssue);
    const accounts = load();
    const stored = accounts[key(email)];
    if (!stored) return fail("wrong-code", "That code isn't right. Ask for a new one.");
    const checked = checkCode(stored, "reset", code);
    if (!checked.ok) {
      save(accounts);
      return checked;
    }
    stored.passwordHash = await hash(password);
    stored.isEmailVerified = true;
    stored.lockedUntil = 0;
    save(accounts);
    return { ok: true, value: undefined };
  },

  async recoverAccount({ email, recoveryCode, password }) {
    await wait();
    const passwordIssue = passwordProblem(password);
    if (passwordIssue) return fail("weak-password", passwordIssue);
    const accounts = load();
    const stored = accounts[key(email)];
    const codeHash = await hash(recoveryCode.trim().toUpperCase());
    const index = stored?.recoveryHashes.indexOf(codeHash) ?? -1;
    if (!stored || index < 0) {
      return fail("wrong-code", "That email and recovery code don't match. Each code works only once.");
    }
    stored.recoveryHashes.splice(index, 1);
    stored.passwordHash = await hash(password);
    stored.lockedUntil = 0;
    save(accounts);
    return { ok: true, value: undefined };
  },

  async createRecoveryCodes() {
    await wait();
    const accounts = load();
    const stored = findCurrent(accounts);
    if (!stored) return fail("not-signed-in", "Sign in again to do this.");
    const letters = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    const pick = () => letters[Math.floor(Math.random() * letters.length)];
    const codes = Array.from({ length: 8 }, () =>
      `${Array.from({ length: 4 }, pick).join("")}-${Array.from({ length: 4 }, pick).join("")}`,
    );
    stored.recoveryHashes = await Promise.all(codes.map(hash));
    save(accounts);
    return { ok: true, value: codes };
  },

  async updateProfile({ name }) {
    await wait();
    const accounts = load();
    const stored = findCurrent(accounts);
    if (!stored) return fail("not-signed-in", "Sign in again to do this.");
    if (!name.trim()) return fail("invalid-email", "Enter a name.");
    stored.name = name.trim().slice(0, 60);
    save(accounts);
    return { ok: true, value: publicAccount(stored) };
  },

  async changeEmail({ email, password }) {
    await wait();
    const emailIssue = emailProblem(email);
    if (emailIssue) return fail("invalid-email", emailIssue);
    const accounts = load();
    const stored = findCurrent(accounts);
    if (!stored) return fail("not-signed-in", "Sign in again to do this.");
    if (stored.passwordHash && stored.passwordHash !== (await hash(password))) {
      return fail("wrong-credentials", "That password isn't right.");
    }
    if (accounts[key(email)] && accounts[key(email)].id !== stored.id) {
      return fail("email-taken", "Another account already uses this email.");
    }
    delete accounts[key(stored.email)];
    stored.email = email.trim();
    stored.isEmailVerified = false;
    const demoEmail = issue(stored, "code");
    accounts[key(email)] = stored;
    save(accounts);
    return { ok: true, value: { account: publicAccount(stored), demoEmail } };
  },

  async changePassword({ current, next }) {
    await wait();
    const passwordIssue = passwordProblem(next);
    if (passwordIssue) return fail("weak-password", passwordIssue);
    const accounts = load();
    const stored = findCurrent(accounts);
    if (!stored) return fail("not-signed-in", "Sign in again to do this.");
    if (stored.passwordHash && stored.passwordHash !== (await hash(current))) {
      return fail("wrong-credentials", "Your current password isn't right.");
    }
    stored.passwordHash = await hash(next);
    save(accounts);
    return { ok: true, value: undefined };
  },

  async deleteAccount(password) {
    await wait();
    const accounts = load();
    const stored = findCurrent(accounts);
    if (!stored) return fail("not-signed-in", "Sign in again to do this.");
    if (stored.passwordHash && stored.passwordHash !== (await hash(password))) {
      return fail("wrong-credentials", "That password isn't right.");
    }
    delete accounts[key(stored.email)];
    save(accounts);
    setCurrent(null);
    return { ok: true, value: undefined };
  },

  async signOut() {
    setCurrent(null);
  },
};
