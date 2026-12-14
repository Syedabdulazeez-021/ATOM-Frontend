"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Mail, KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { notify } from "@/components/ui/toaster";
import { auth, emailProblem } from "@/lib/auth";
import { getSupabase } from "@/lib/supabase/client";
import { safeNextPath } from "@/lib/supabase/next-path";
import { Field, PasswordField } from "./field";

/** How long to wait before sending another link. */
const RESEND_SECONDS = 60;

const linkProblems: Record<string, string> = {
  expired: "That link is too old or was used already. Ask for a new one.",
  link: "That link didn't work. Ask for a new one.",
};

type Mode = "password" | "link";
type Status = "idle" | "busy" | "sent" | "google";

/**
 * Three ways in: email and password, an emailed link, or Google.
 * - Password: the account service (pretend for now, see `lib/auth`).
 * - Link and Google: Supabase when it is set up; otherwise pretend, with every
 *   step shown and nothing sent.
 */
export function SignInForm({ isLinkDemo }: { isLinkDemo: boolean }) {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNextPath(params.get("next"));
  const [mode, setMode] = useState<Mode>("password");
  const [email, setEmail] = useState(params.get("email") ?? "");
  const [password, setPassword] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [errors, setErrors] = useState<{ email?: string | null; password?: string | null; form?: string | null }>(() => {
    const code = params.get("problem");
    return code ? { form: linkProblems[code] ?? linkProblems.link } : {};
  });
  const [waitSeconds, setWaitSeconds] = useState(0);

  useEffect(() => {
    const hash = new URLSearchParams(window.location.hash.slice(1));
    if (!hash.get("error")) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- only readable in the browser
    setErrors({ form: hash.get("error_code") === "otp_expired" ? linkProblems.expired : linkProblems.link });
  }, []);

  useEffect(() => {
    if (waitSeconds <= 0) return;
    const timer = setTimeout(() => setWaitSeconds(waitSeconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [waitSeconds]);

  const callback = `/auth/callback?next=${encodeURIComponent(next)}`;

  async function signInWithPassword() {
    const emailIssue = emailProblem(email);
    const passwordIssue = password ? null : "Enter your password.";
    setErrors({ email: emailIssue, password: passwordIssue });
    if (emailIssue || passwordIssue) return;
    setStatus("busy");
    const result = await auth.signIn({ email, password });
    if (result.ok) {
      notify.success(`Welcome back, ${result.value.name.split(" ")[0]}`);
      router.push(next);
      return;
    }
    setStatus("idle");
    if (result.problem === "not-verified") {
      const sent = await auth.sendVerificationCode(email);
      if (sent.ok && sent.value.demoEmail) sessionStorage.setItem("atom-demo-code", sent.value.demoEmail.code);
      router.push(`/verify-email?email=${encodeURIComponent(email.trim())}&next=${encodeURIComponent(next)}&resent=1`);
      return;
    }
    setErrors({ form: result.message });
  }

  async function sendLink() {
    const emailIssue = emailProblem(email);
    setErrors({ email: emailIssue });
    if (emailIssue) return;
    setStatus("busy");
    if (isLinkDemo) {
      await new Promise((resolve) => setTimeout(resolve, 700));
      setStatus("sent");
      setWaitSeconds(RESEND_SECONDS);
      return;
    }
    try {
      const result = await getSupabase()?.auth.signInWithOtp({
        email: email.trim(),
        options: { emailRedirectTo: `${window.location.origin}${callback}` },
      });
      if (!result) throw new Error("Sign-in isn't set up");
      if (result.error) {
        setStatus("idle");
        const seconds = Number(/after (\d+) seconds/.exec(result.error.message)?.[1]);
        if (seconds > 0) {
          setWaitSeconds(seconds);
          setErrors({ form: "Please wait a moment before asking for another link." });
          return;
        }
        setErrors({
          form:
            result.error.status === 429
              ? "Too many tries. Wait a few minutes, then ask for a new link."
              : "We couldn't send the link. Check the email and try again.",
        });
        return;
      }
      setStatus("sent");
      setWaitSeconds(RESEND_SECONDS);
    } catch {
      setStatus("idle");
      setErrors({ form: "We couldn't send the link. Check your connection and try again." });
    }
  }

  async function openDemoLink() {
    await auth.signInWithoutPassword(email);
    router.push(next);
  }

  async function signInWithGoogle() {
    setErrors({});
    setStatus("google");
    if (isLinkDemo) {
      await new Promise((resolve) => setTimeout(resolve, 900));
      await auth.signInWithoutPassword("google.demo@example.com");
      notify.info("Signed in with a demo Google account", "No Google account was used.");
      router.push(next);
      return;
    }
    const result = await getSupabase()
      ?.auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${window.location.origin}${callback}` } })
      .catch(() => null);
    if (!result || result.error) {
      setStatus("idle");
      setErrors({ form: "Google sign-in didn't start. Try again, or use your email." });
    }
  }

  const formError = errors.form && (
    <p role="alert" className="animate-rise rounded-xl bg-destructive/10 px-3 py-2.5 text-sm text-destructive">
      {errors.form}
    </p>
  );

  if (status === "sent") {
    return (
      <div role="status" className="animate-rise space-y-3">
        <div className="grid size-12 place-items-center rounded-2xl bg-foreground/8">
          <Mail className="size-5" aria-hidden="true" />
        </div>
        <p className="font-medium">Check your email</p>
        <p className="text-sm text-muted-foreground">
          We sent a link to <span className="text-foreground">{email.trim()}</span>. Open it in this browser to sign in.
        </p>
        {isLinkDemo && (
          <Button className="h-11 w-full text-base" onClick={() => void openDemoLink()}>
            Open the sign-in link (demo)
          </Button>
        )}
        <Button variant="outline" className="h-11 w-full" disabled={waitSeconds > 0} onClick={() => void sendLink()}>
          {waitSeconds > 0 ? `Send again in ${waitSeconds}s` : "Send the link again"}
        </Button>
        <Button
          variant="ghost"
          className="h-11 w-full text-muted-foreground"
          onClick={() => {
            setErrors({});
            setStatus("idle");
          }}
        >
          Use another email
        </Button>
        {formError}
      </div>
    );
  }

  const isBusy = status !== "idle";
  return (
    <div className="space-y-4">
      <form
        noValidate
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          void (mode === "password" ? signInWithPassword() : sendLink());
        }}
      >
        <Field
          label="Email"
          type="email"
          autoComplete="email"
          inputMode="email"
          placeholder="you@example.com"
          value={email}
          error={errors.email}
          onChange={(event) => setEmail(event.target.value)}
        />
        {mode === "password" && (
          <PasswordField
            label="Password"
            autoComplete="current-password"
            value={password}
            error={errors.password}
            onChange={(event) => setPassword(event.target.value)}
            aside={
              <Link
                href={`/forgot-password${email ? `?email=${encodeURIComponent(email.trim())}` : ""}`}
                className="text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
              >
                Forgot password?
              </Link>
            }
          />
        )}
        {formError}
        <Button type="submit" className="h-11 w-full text-base" disabled={isBusy || (mode === "link" && waitSeconds > 0)}>
          {status === "busy"
            ? mode === "password"
              ? "Signing in…"
              : "Sending…"
            : mode === "password"
              ? "Sign in"
              : waitSeconds > 0
                ? `Wait ${waitSeconds}s`
                : "Email me a sign-in link"}
        </Button>
      </form>
      <button
        type="button"
        onClick={() => {
          setErrors({});
          setMode(mode === "password" ? "link" : "password");
        }}
        className="flex w-full items-center justify-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        {mode === "password" ? <Mail className="size-4" aria-hidden="true" /> : <KeyRound className="size-4" aria-hidden="true" />}
        {mode === "password" ? "Email me a sign-in link instead" : "Use my password instead"}
      </button>
      <div aria-hidden="true" className="flex items-center gap-3 text-xs text-muted-foreground">
        <span className="h-px flex-1 bg-border" />
        or
        <span className="h-px flex-1 bg-border" />
      </div>
      <Button variant="outline" className="h-11 w-full text-base" disabled={isBusy} onClick={() => void signInWithGoogle()}>
        <GoogleMark />
        {status === "google" ? "Opening Google…" : "Continue with Google"}
      </Button>
    </div>
  );
}

export function GoogleMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4">
      <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.2-2.1 3.5-5.1 3.5-8.7Z" />
      <path fill="#34A853" d="M12 24c3.2 0 6-1.1 7.9-2.9l-3.9-3c-1 .7-2.4 1.2-4 1.2-3.1 0-5.7-2.1-6.7-4.9h-4v3.1A12 12 0 0 0 12 24Z" />
      <path fill="#FBBC05" d="M5.3 14.4a7.2 7.2 0 0 1 0-4.7V6.6h-4a12 12 0 0 0 0 10.8l4-3Z" />
      <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c1-2.9 3.6-4.9 6.7-4.9Z" />
    </svg>
  );
}
