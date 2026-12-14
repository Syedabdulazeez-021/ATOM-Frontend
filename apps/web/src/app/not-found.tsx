import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/atom/logo";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { NEW_CONVERSATION_PATH } from "@/lib/paths";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center px-4 py-12 text-center">
      <Logo className="text-2xl" />
      <h1 className="mt-10 text-2xl font-semibold tracking-tight">This page doesn&apos;t exist</h1>
      <p className="mt-2 text-muted-foreground">The link may be wrong or out of date.</p>
      <Link
        href={NEW_CONVERSATION_PATH}
        className={cn(buttonVariants(), "mt-8 h-11 px-5 text-base")}
      >
        Start a new conversation
      </Link>
    </main>
  );
}
