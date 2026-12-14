import { Suspense } from "react";
import type { Metadata } from "next";
import { BlackHole } from "@/components/atom/black-hole";
import { Logo } from "@/components/atom/logo";
import { SignInForm } from "@/components/atom/sign-in-form";
import { SpaceScene } from "@/components/atom/space-scene";
import { supabaseSettings } from "@/lib/supabase/settings";

export const metadata: Metadata = { title: "Sign in" };

/** Until Supabase is set up, signing in is pretend and any email works. */
export default function SignInPage() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center overflow-hidden px-4 py-12 text-center">
      <SpaceScene />
      {/* A soft shade behind the words, so they stay easy to read over space. */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-[4] bg-[radial-gradient(ellipse_34rem_26rem_at_50%_68%,rgb(0_0_0/0.55),transparent)]"
      />
      <Logo animated className="text-2xl" />
      <BlackHole
        isFull
        sizes="(min-width: 640px) 608px, 130vw"
        className="-my-6 w-[130vw] sm:w-152"
      />
      <h1 className="text-2xl font-semibold tracking-tight text-balance">
        Think it through with ATOM
      </h1>
      <p className="mt-2 max-w-sm text-balance text-muted-foreground">
        Chat about your goal while ATOM does the research in the background.
      </p>
      <Suspense>
        <SignInForm isDemo={!supabaseSettings} />
      </Suspense>
      {!supabaseSettings && (
        <p className="mt-6 text-xs text-muted-foreground/70">
          Demo mode: Supabase isn&apos;t connected yet, so no email is sent.
        </p>
      )}
    </main>
  );
}
