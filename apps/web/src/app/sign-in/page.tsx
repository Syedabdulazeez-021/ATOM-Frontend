import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell, DemoNote } from "@/components/auth/auth-shell";
import { SignInForm } from "@/components/auth/sign-in-form";
import { supabaseSettings } from "@/lib/supabase/settings";

export const metadata: Metadata = { title: "Sign in" };

export default function SignInPage() {
  return (
    <AuthShell
      showBlackHole
      title={<>Welcome <em>back</em></>}
      subtitle="Sign in to carry on with your conversations."
      footer={
        <>
          New to ATOM?{" "}
          <Link href="/sign-up" className="font-medium text-foreground underline-offset-4 hover:underline">
            Create an account
          </Link>
          <span className="mx-2 text-foreground/20">·</span>
          <Link href="/recover" className="underline-offset-4 hover:text-foreground hover:underline">
            Can&apos;t get in?
          </Link>
        </>
      }
    >
      <Suspense>
        <SignInForm isLinkDemo={!supabaseSettings} />
      </Suspense>
      <DemoNote />
    </AuthShell>
  );
}
