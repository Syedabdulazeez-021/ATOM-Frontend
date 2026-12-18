"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronRight, KeyRound, LifeBuoy, MailQuestion } from "lucide-react";
import { Button } from "@/components/ui/button";
import { notify } from "@/components/ui/toaster";
import { auth, emailProblem, passwordProblem } from "@/lib/auth";
import { AuthButton } from "./auth-button";
import { Field, PasswordField } from "./field";

const choices = [
  { href: "/forgot-password", icon: KeyRound, title: "I forgot my password", text: "Get a code by email and set a new one." },
  { href: "/verify-email", icon: MailQuestion, title: "I never got the confirmation email", text: "Sign in and we'll send a new code." },
];

/**
 * Ways back in. The last one is for people who can't open their email: a
 * one-time recovery code saved from Settings.
 */
export function RecoverForm() {
  const router = useRouter();
  const [isUsingCode, setIsUsingCode] = useState(false);
  const [email, setEmail] = useState("");
  const [recoveryCode, setRecoveryCode] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Record<string, string | null>>({});
  const [isBusy, setIsBusy] = useState(false);

  async function submit() {
    const found = {
      email: emailProblem(email),
      recoveryCode: /^[A-Z0-9]{4}-?[A-Z0-9]{4}$/i.test(recoveryCode.trim()) ? null : "Recovery codes look like ABCD-1234.",
      password: passwordProblem(password),
    };
    setErrors(found);
    if (Object.values(found).some(Boolean)) return;
    setIsBusy(true);
    const normalized = recoveryCode.trim().toUpperCase().replace(/^([A-Z0-9]{4})-?([A-Z0-9]{4})$/, "$1-$2");
    const result = await auth.recoverAccount({ email, recoveryCode: normalized, password });
    setIsBusy(false);
    if (!result.ok) {
      setErrors(result.problem === "weak-password" ? { password: result.message } : { recoveryCode: result.message });
      return;
    }
    notify.success("You're back in", "Your password is changed. That recovery code is now used up.");
    router.push(`/sign-in?email=${encodeURIComponent(email.trim())}`);
  }

  if (!isUsingCode) {
    return (
      <div className="space-y-2">
        {choices.map(({ href, icon: Icon, title, text }) => (
          <Link
            key={href}
            href={href === "/verify-email" ? "/sign-in" : href}
            className="group flex items-center gap-3 rounded-2xl border border-foreground/10 bg-foreground/[0.03] p-3.5 transition-colors hover:border-foreground/20 hover:bg-foreground/[0.06]"
          >
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-foreground/8">
              <Icon className="size-4" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-medium">{title}</span>
              <span className="block text-xs text-muted-foreground">{text}</span>
            </span>
            <ChevronRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </Link>
        ))}
        <button
          type="button"
          onClick={() => setIsUsingCode(true)}
          className="group flex w-full items-center gap-3 rounded-2xl border border-foreground/10 bg-foreground/[0.03] p-3.5 text-left transition-colors hover:border-foreground/20 hover:bg-foreground/[0.06]"
        >
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-foreground/8">
            <LifeBuoy className="size-4" aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-medium">I can&apos;t open my email</span>
            <span className="block text-xs text-muted-foreground">Use one of the recovery codes you saved.</span>
          </span>
          <ChevronRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
        </button>
      </div>
    );
  }

  return (
    <form
      noValidate
      className="animate-rise space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <Field label="Email" type="email" autoComplete="email" value={email} error={errors.email} onChange={(event) => setEmail(event.target.value)} />
      <Field
        label="Recovery code"
        autoComplete="off"
        spellCheck={false}
        placeholder="ABCD-1234"
        hint="You can make recovery codes in Settings, under Account."
        className="font-mono tracking-wider uppercase"
        value={recoveryCode}
        error={errors.recoveryCode}
        onChange={(event) => setRecoveryCode(event.target.value)}
      />
      <PasswordField
        label="New password"
        autoComplete="new-password"
        showStrength
        value={password}
        error={errors.password}
        onChange={(event) => setPassword(event.target.value)}
      />
      <AuthButton type="submit" disabled={isBusy}>
        {isBusy ? "Checking…" : "Get back in"}
      </AuthButton>
      <Button type="button" variant="ghost" className="h-10 w-full text-muted-foreground" onClick={() => setIsUsingCode(false)}>
        Other ways back in
      </Button>
    </form>
  );
}
