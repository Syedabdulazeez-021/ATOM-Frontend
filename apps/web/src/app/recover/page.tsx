import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell, DemoNote } from "@/components/auth/auth-shell";
import { RecoverForm } from "@/components/auth/recover-form";

export const metadata: Metadata = { title: "Get back into your account" };

export default function Page() {
  return (
    <AuthShell
      title={<>Get back <em>in</em></>}
      subtitle="Pick what&apos;s stopping you, and we&apos;ll help you back in."
      footer={
        <Link href="/sign-in" className="underline-offset-4 hover:text-foreground hover:underline">
          Back to sign in
        </Link>
      }
    >
      <Suspense>
        <RecoverForm />
      </Suspense>
      <DemoNote />
    </AuthShell>
  );
}
