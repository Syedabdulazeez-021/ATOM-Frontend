"use client";

import { Logo } from "@/components/atom/logo";
import { Button, buttonVariants } from "@/components/ui/button";
import { NEW_CONVERSATION_PATH } from "@/lib/paths";
import { cn } from "@/lib/utils";

/** The last resort, for mistakes nothing else caught. */
export default function ErrorPage() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center px-4 py-12 text-center">
      <Logo className="text-2xl" />
      <h1 className="mt-10 text-2xl font-semibold tracking-tight">Something went wrong</h1>
      <p className="mt-2 max-w-sm text-balance text-muted-foreground">
        This page ran into a problem. Your other conversations are safe.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        {/* Loads the whole page again, which also clears whatever went wrong in memory. */}
        <Button className="h-11 px-5 text-base" onClick={() => window.location.reload()}>
          Try again
        </Button>
        {/* A normal link, so everything starts fresh. */}
        <a
          href={NEW_CONVERSATION_PATH}
          className={cn(buttonVariants({ variant: "outline" }), "h-11 px-5 text-base")}
        >
          Start a new conversation
        </a>
      </div>
    </main>
  );
}
