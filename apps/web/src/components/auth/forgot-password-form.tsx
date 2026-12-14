"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Mail } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { auth, emailProblem } from "@/lib/auth";
import { cn } from "@/lib/utils";
import { DemoInbox } from "./auth-shell";
import { Field } from "./field";

export function ForgotPasswordForm() {
  const params = useSearchParams();
  const [email, setEmail] = useState(params.get("email") ?? "");
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [sent, setSent] = useState<{ demoCode?: string } | null>(null);

  async function submit() {
    const problem = emailProblem(email);
    setError(problem);
    if (problem) return;
    setIsBusy(true);
    const result = await auth.requestPasswordReset(email);
    setIsBusy(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    if (result.value.demoEmail) sessionStorage.setItem("atom-demo-reset", result.value.demoEmail.code);
    setSent({ demoCode: result.value.demoEmail?.code });
  }

  const resetLink = `/reset-password?email=${encodeURIComponent(email.trim())}`;

  if (sent) {
    return (
      <div role="status" className="animate-rise space-y-3 text-sm">
        <div className="grid size-12 place-items-center rounded-2xl bg-foreground/8">
          <Mail className="size-5" aria-hidden="true" />
        </div>
        <p className="font-medium">Check your email</p>
        <p className="text-muted-foreground">
          If <span className="text-foreground">{email.trim()}</span> has an account, a code to reset the password is on its way. It
          works for 10 minutes.
        </p>
        <Link href={resetLink} className={cn(buttonVariants(), "h-11 w-full text-base")}>
          Enter the code
        </Link>
        <Button variant="ghost" className="h-10 w-full text-muted-foreground" onClick={() => setSent(null)}>
          Use another email
        </Button>
        {sent.demoCode ? (
          <DemoInbox what="Your reset code" code={sent.demoCode} />
        ) : (
          <p className="rounded-xl border border-dashed border-foreground/15 px-3 py-2.5 text-xs text-muted-foreground">
            Demo: there&apos;s no account with that email in this browser, so no code was made. A real service shows this same
            screen either way, so nobody can learn which emails have accounts.
          </p>
        )}
      </div>
    );
  }

  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <Field
        label="Email"
        type="email"
        inputMode="email"
        autoComplete="email"
        placeholder="you@example.com"
        value={email}
        error={error}
        onChange={(event) => setEmail(event.target.value)}
      />
      <Button type="submit" className="h-11 w-full text-base" disabled={isBusy}>
        {isBusy ? "Sending…" : "Send me a code"}
      </Button>
      <p className="text-center text-sm text-muted-foreground">
        Can&apos;t open your email?{" "}
        <Link href="/recover" className="text-foreground underline-offset-4 hover:underline">
          Use a recovery code
        </Link>
      </p>
    </form>
  );
}
