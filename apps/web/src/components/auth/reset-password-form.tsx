"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { notify } from "@/components/ui/toaster";
import { auth, emailProblem, passwordProblem } from "@/lib/auth";
import { DemoInbox } from "./auth-shell";
import { CodeField, Field, PasswordField } from "./field";

export function ResetPasswordForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [email, setEmail] = useState(params.get("email") ?? "");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [demoCode, setDemoCode] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string | null>>({});
  const [isBusy, setIsBusy] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- only readable in the browser
    setDemoCode(sessionStorage.getItem("atom-demo-reset"));
  }, []);

  async function submit() {
    const found = {
      email: emailProblem(email),
      code: code.length === 6 ? null : "Enter all 6 digits.",
      password: passwordProblem(password),
      again: again === password ? null : "The two passwords don't match.",
    };
    setErrors(found);
    if (Object.values(found).some(Boolean)) return;
    setIsBusy(true);
    const result = await auth.resetPassword({ email, code, password });
    setIsBusy(false);
    if (!result.ok) {
      setErrors(result.problem === "weak-password" ? { password: result.message } : { code: result.message });
      return;
    }
    sessionStorage.removeItem("atom-demo-reset");
    notify.success("Password changed", "Sign in with your new password.");
    router.push(`/sign-in?email=${encodeURIComponent(email.trim())}`);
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
      {!params.get("email") && (
        <Field
          label="Email"
          type="email"
          autoComplete="email"
          value={email}
          error={errors.email}
          onChange={(event) => setEmail(event.target.value)}
        />
      )}
      <CodeField label="Code from your email" value={code} error={errors.code} onChange={setCode} autoFocus />
      <PasswordField
        label="New password"
        autoComplete="new-password"
        showStrength
        value={password}
        error={errors.password}
        onChange={(event) => setPassword(event.target.value)}
      />
      <PasswordField
        label="New password again"
        autoComplete="new-password"
        value={again}
        error={errors.again}
        onChange={(event) => setAgain(event.target.value)}
      />
      <Button type="submit" className="h-11 w-full text-base" disabled={isBusy}>
        {isBusy ? "Saving…" : "Save new password"}
      </Button>
      <p className="text-center text-sm text-muted-foreground">
        No code?{" "}
        <Link href={`/forgot-password?email=${encodeURIComponent(email)}`} className="text-foreground underline-offset-4 hover:underline">
          Ask for a new one
        </Link>
      </p>
      {demoCode && <DemoInbox what="Your reset code" code={demoCode} onUse={() => setCode(demoCode)} />}
    </form>
  );
}
