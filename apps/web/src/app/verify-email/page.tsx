import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/auth/auth-shell";
import { VerifyEmailForm } from "@/components/auth/verify-email-form";

export const metadata: Metadata = { title: "Confirm your email" };

export default function VerifyEmailPage() {
  return (
    <AuthShell
      title="Confirm your email"
      subtitle="We sent a 6-digit code to your email. Enter it here to finish."
      showBlackHole={false}
      footer={
        <Link href="/sign-up" className="underline-offset-4 hover:text-foreground hover:underline">
          Used the wrong email? Start again
        </Link>
      }
    >
      <Suspense>
        <VerifyEmailForm />
      </Suspense>
    </AuthShell>
  );
}
