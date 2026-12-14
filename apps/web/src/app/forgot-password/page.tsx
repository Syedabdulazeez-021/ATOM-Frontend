import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell, DemoNote } from "@/components/auth/auth-shell";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";

export const metadata: Metadata = { title: "Reset your password" };

export default function Page() {
  return (
    <AuthShell
      title="Reset your password"
      subtitle="Enter your email and we&apos;ll send you a code to set a new password."
      showBlackHole={false}
      footer={
        <Link href="/sign-in" className="underline-offset-4 hover:text-foreground hover:underline">
          Back to sign in
        </Link>
      }
    >
      <Suspense>
        <ForgotPasswordForm />
      </Suspense>
      <DemoNote />
    </AuthShell>
  );
}
