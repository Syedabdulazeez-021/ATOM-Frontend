import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell, DemoNote } from "@/components/auth/auth-shell";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";

export const metadata: Metadata = { title: "Set a new password" };

export default function Page() {
  return (
    <AuthShell
      title="Set a new password"
      subtitle="Enter the code from your email and choose a new password."
      showBlackHole={false}
      footer={
        <Link href="/sign-in" className="underline-offset-4 hover:text-foreground hover:underline">
          Back to sign in
        </Link>
      }
    >
      <Suspense>
        <ResetPasswordForm />
      </Suspense>
      <DemoNote />
    </AuthShell>
  );
}
