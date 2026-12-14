"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getSupabase } from "@/lib/supabase/client";
import { startDemoSession } from "@/lib/supabase/demo-session";
import { safeNextPath } from "@/lib/supabase/next-path";

/** How long to wait before sending another link. Supabase limits them too. */
const RESEND_SECONDS = 60;

const linkProblems: Record<string, string> = {
  expired: "That link is too old or was used already. Ask for a new one.",
  link: "That link didn't work. Ask for a new one.",
};

type Status = "idle" | "sending" | "sent" | "google";

/**
 * Sign in with an emailed link, so there is no password, or a Google account.
 * In the demo nothing is sent: it only shows the steps, then opens the chat.
 */
export function SignInForm({ isDemo }: { isDemo: boolean }) {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNextPath(params.get("next"));
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [problem, setProblem] = useState<string | null>(() => {
    const code = params.get("problem");
    return code ? (linkProblems[code] ?? linkProblems.link) : null;
  });
  const [waitSeconds, setWaitSeconds] = useState(0);

  // Supabase can also put a problem after the # in the address.
  useEffect(() => {
    const hash = new URLSearchParams(window.location.hash.slice(1));
    if (!hash.get("error")) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- only readable in the browser
    setProblem(hash.get("error_code") === "otp_expired" ? linkProblems.expired : linkProblems.link);
  }, []);

  useEffect(() => {
    if (waitSeconds <= 0) return;
    const timer = setTimeout(() => setWaitSeconds(waitSeconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [waitSeconds]);

  function enterDemo() {
    startDemoSession();
    router.push(next);
  }

  const callback = `/auth/callback?next=${encodeURIComponent(next)}`;

  async function sendLink() {
    const address = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) {
      setProblem("That doesn't look like an email address. Check it and try again.");
      return;
    }
    setProblem(null);
    setStatus("sending");
    if (isDemo) {
      // Looks like sending, but nothing leaves this computer.
      await new Promise((resolve) => setTimeout(resolve, 700));
      setStatus("sent");
      setWaitSeconds(RESEND_SECONDS);
      return;
    }
    try {
      const result = await getSupabase()?.auth.signInWithOtp({
        email: address,
        options: { emailRedirectTo: `${window.location.origin}${callback}` },
      });
      if (!result) throw new Error("Sign-in isn't set up");
      if (result.error) {
        setStatus(status === "sent" ? "sent" : "idle");
        // Supabase waits about a minute between links to the same email.
        const seconds = Number(/after (\d+) seconds/.exec(result.error.message)?.[1]);
        if (seconds > 0) {
          setWaitSeconds(seconds);
          setProblem("Please wait a moment before asking for another link.");
          return;
        }
        setProblem(
          /email rate limit/i.test(result.error.message)
            ? "Supabase's free email service can only send 2 sign-in emails an hour. Please try again later, or use a link you already received."
            : result.error.status === 429
              ? "Too many tries. Wait a few minutes, then ask for a new link."
            : result.error.status && result.error.status < 500 && result.error.status !== 401
              ? "That email didn't work. Check it and try again."
              : "We couldn't send the link. Check your connection and try again.",
        );
        return;
      }
      setStatus("sent");
      setWaitSeconds(RESEND_SECONDS);
    } catch {
      setStatus(status === "sent" ? "sent" : "idle");
      setProblem("We couldn't send the link. Check your connection and try again.");
    }
  }

  async function signInWithGoogle() {
    setProblem(null);
    setStatus("google");
    if (isDemo) {
      await new Promise((resolve) => setTimeout(resolve, 900));
      enterDemo();
      return;
    }
    // Leaves this page for Google, then comes back through the callback.
    const result = await getSupabase()
      ?.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: `${window.location.origin}${callback}` },
      })
      .catch(() => null);
    if (!result || result.error) {
      setStatus("idle");
      setProblem("Google sign-in didn't start. Try again, or use your email.");
    }
  }

  const alert = problem && (
    <p role="alert" className="text-sm text-destructive">
      {problem}
    </p>
  );

  if (status === "sent") {
    return (
      <div role="status" className="mt-8 w-full max-w-xs space-y-3">
        <p className="font-medium">Check your email</p>
        <p className="text-muted-foreground">
          We sent a link to <span className="text-foreground">{email.trim()}</span>. Open it in this
          browser to sign in.
        </p>
        {isDemo && (
          <Button className="h-11 w-full text-base" onClick={enterDemo}>
            Open the sign-in link (demo)
          </Button>
        )}
        <Button
          variant="outline"
          className="h-11 w-full"
          disabled={waitSeconds > 0}
          onClick={() => void sendLink()}
        >
          {waitSeconds > 0 ? `Send again in ${waitSeconds}s` : "Send the link again"}
        </Button>
        <Button
          variant="ghost"
          className="h-11 w-full text-muted-foreground"
          onClick={() => {
            setProblem(null);
            setStatus("idle");
          }}
        >
          Use another email
        </Button>
        {alert}
      </div>
    );
  }

  const isBusy = status !== "idle";
  return (
    <div className="mt-8 w-full max-w-xs space-y-3">
      <form
        noValidate
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          void sendLink();
        }}
      >
        <Input
          type="email"
          autoComplete="email"
          aria-label="Your email"
          placeholder="Your email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className="h-11 text-center"
        />
        <Button type="submit" className="h-11 w-full text-base" disabled={isBusy || !email.trim() || waitSeconds > 0}>
          {status === "sending"
            ? "Sending…"
            : waitSeconds > 0
              ? `Wait ${waitSeconds}s`
              : "Email me a sign-in link"}
        </Button>
      </form>
      <div aria-hidden="true" className="flex items-center gap-3 text-xs text-muted-foreground">
        <span className="h-px flex-1 bg-border" />
        or
        <span className="h-px flex-1 bg-border" />
      </div>
      <Button
        variant="outline"
        className="h-11 w-full text-base"
        disabled={isBusy}
        onClick={() => void signInWithGoogle()}
      >
        <GoogleMark />
        {status === "google" ? "Opening Google…" : "Continue with Google"}
      </Button>
      {alert}
    </div>
  );
}

function GoogleMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4">
      <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.2-2.1 3.5-5.1 3.5-8.7Z" />
      <path fill="#34A853" d="M12 24c3.2 0 6-1.1 7.9-2.9l-3.9-3c-1 .7-2.4 1.2-4 1.2-3.1 0-5.7-2.1-6.7-4.9h-4v3.1A12 12 0 0 0 12 24Z" />
      <path fill="#FBBC05" d="M5.3 14.4a7.2 7.2 0 0 1 0-4.7V6.6h-4a12 12 0 0 0 0 10.8l4-3Z" />
      <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c1-2.9 3.6-4.9 6.7-4.9Z" />
    </svg>
  );
}
