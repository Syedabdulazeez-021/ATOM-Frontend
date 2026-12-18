"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { notify } from "@/components/ui/toaster";
import { auth } from "@/lib/auth";
import { safeNextPath } from "@/lib/supabase/next-path";
import { AuthButton } from "./auth-button";
import { DemoInbox } from "./auth-shell";
import { CodeField } from "./field";

const RESEND_SECONDS = 45;

/** The 6-digit code step after signing up, or after changing the email. */
export function VerifyEmailForm() {
  const router = useRouter();
  const params = useSearchParams();
  const email = params.get("email") ?? "";
  const next = safeNextPath(params.get("next"));
  const [code, setCode] = useState("");
  const [demoCode, setDemoCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [waitSeconds, setWaitSeconds] = useState(RESEND_SECONDS);

  // The demo's "email" was left here by the page before.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- only readable in the browser
    setDemoCode(sessionStorage.getItem("atom-demo-code"));
  }, []);

  useEffect(() => {
    if (waitSeconds <= 0) return;
    const timer = setTimeout(() => setWaitSeconds(waitSeconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [waitSeconds]);

  async function verify(value = code) {
    if (value.length < 6) {
      setError("Enter all 6 digits.");
      return;
    }
    setError(null);
    setIsBusy(true);
    const result = await auth.verifyEmail(email, value);
    if (!result.ok) {
      setIsBusy(false);
      setError(result.message);
      return;
    }
    sessionStorage.removeItem("atom-demo-code");
    notify.success("Email confirmed", `Welcome to ATOM, ${result.value.name.split(" ")[0]}.`);
    router.push(next);
  }

  async function resend() {
    setError(null);
    setWaitSeconds(RESEND_SECONDS);
    const result = await auth.sendVerificationCode(email);
    if (result.ok && result.value.demoEmail) {
      sessionStorage.setItem("atom-demo-code", result.value.demoEmail.code);
      setDemoCode(result.value.demoEmail.code);
    }
    notify.info("New code sent", `If ${email} has an account waiting, a new code is on its way.`);
  }

  if (!email) {
    return (
      <div className="space-y-3 text-sm text-muted-foreground">
        <p>This page needs the email you signed up with.</p>
        <AuthButton onClick={() => router.push("/sign-up")}>
          Go to sign up
        </AuthButton>
      </div>
    );
  }

  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        void verify();
      }}
    >
      <p className="flex items-center gap-2.5 rounded-xl bg-foreground/5 px-3 py-2.5 text-sm">
        <MailCheck className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <span className="min-w-0 truncate">{email}</span>
      </p>
      <CodeField
        autoFocus
        value={code}
        error={error}
        onChange={(value) => {
          setCode(value);
          if (value.length === 6) void verify(value);
        }}
      />
      <AuthButton type="submit" disabled={isBusy}>
        {isBusy ? "Checking…" : "Confirm email"}
      </AuthButton>
      <Button type="button" variant="ghost" className="h-10 w-full text-muted-foreground" disabled={waitSeconds > 0} onClick={() => void resend()}>
        {waitSeconds > 0 ? `Send a new code in ${waitSeconds}s` : "Send a new code"}
      </Button>
      {demoCode && (
        <DemoInbox
          what="Your code"
          code={demoCode}
          onUse={() => {
            setCode(demoCode);
            void verify(demoCode);
          }}
        />
      )}
    </form>
  );
}
