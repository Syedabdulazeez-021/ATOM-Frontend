import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell, DemoNote } from "@/components/auth/auth-shell";
import { SignUpForm } from "@/components/auth/sign-up-form";

export const metadata: Metadata = { title: "Create your account" };

export default function SignUpPage() {
  return (
    <AuthShell
      showBlackHole
      title={<>Create your <em>account</em></>}
      subtitle="Tell ATOM your goal. It plans the work and shows you what it finds."
      footer={
        <>
          Already have an account?{" "}
          <Link href="/sign-in" className="font-medium text-foreground underline-offset-4 hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <Suspense>
        <SignUpForm />
      </Suspense>
      <DemoNote />
    </AuthShell>
  );
}
