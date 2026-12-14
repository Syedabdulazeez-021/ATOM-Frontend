"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { auth, emailProblem, passwordProblem } from "@/lib/auth";
import { safeNextPath } from "@/lib/supabase/next-path";
import { Field, PasswordField } from "./field";

/** Name, email and password, then on to confirming the email. */
export function SignUpForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNextPath(params.get("next"));
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string | null>>({});

  async function submit() {
    const found = {
      name: name.trim() ? null : "Enter your name.",
      email: emailProblem(email),
      password: passwordProblem(password),
      agreed: agreed ? null : "Please agree to continue.",
    };
    setErrors(found);
    if (Object.values(found).some(Boolean)) return;
    setIsBusy(true);
    const result = await auth.signUp({ name, email, password });
    if (!result.ok) {
      setIsBusy(false);
      setErrors(
        result.problem === "email-taken"
          ? { email: result.message }
          : result.problem === "weak-password"
            ? { password: result.message }
            : { form: result.message },
      );
      return;
    }
    // The demo hands over the code a real service would email.
    if (result.value.demoEmail) sessionStorage.setItem("atom-demo-code", result.value.demoEmail.code);
    router.push(`/verify-email?email=${encodeURIComponent(email.trim())}&next=${encodeURIComponent(next)}`);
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
        label="Name"
        autoComplete="name"
        placeholder="What should ATOM call you?"
        value={name}
        error={errors.name}
        onChange={(event) => setName(event.target.value)}
      />
      <Field
        label="Email"
        type="email"
        inputMode="email"
        autoComplete="email"
        placeholder="you@example.com"
        value={email}
        error={errors.email}
        onChange={(event) => setEmail(event.target.value)}
      />
      <PasswordField
        label="Password"
        autoComplete="new-password"
        showStrength
        hint="At least 8 characters, with letters and a number."
        value={password}
        error={errors.password}
        onChange={(event) => setPassword(event.target.value)}
      />
      <div className="space-y-1.5">
        <label className="flex cursor-pointer items-start gap-3 text-sm text-muted-foreground">
          <input
            type="checkbox"
            checked={agreed}
            onChange={(event) => setAgreed(event.target.checked)}
            aria-invalid={errors.agreed ? true : undefined}
            className="mt-0.5 size-4 shrink-0 cursor-pointer accent-foreground"
          />
          <span>I understand ATOM is a preview: agents may get things wrong, so I&apos;ll check findings against their sources.</span>
        </label>
        {errors.agreed && (
          <p role="alert" className="animate-rise text-xs text-destructive">
            {errors.agreed}
          </p>
        )}
      </div>
      {errors.form && (
        <p role="alert" className="animate-rise rounded-xl bg-destructive/10 px-3 py-2.5 text-sm text-destructive">
          {errors.form}
        </p>
      )}
      <Button type="submit" className="h-11 w-full text-base" disabled={isBusy}>
        {isBusy ? "Creating your account…" : "Create account"}
      </Button>
    </form>
  );
}
