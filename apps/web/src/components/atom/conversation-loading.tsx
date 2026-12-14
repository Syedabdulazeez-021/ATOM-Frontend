import { Logo } from "@/components/atom/logo";

/** Shown while a conversation opens. It waits a little first, so it never flashes. */
export function ConversationLoading() {
  return (
    <main className="animate-in fill-mode-both delay-400 duration-200 fade-in flex flex-1 flex-col items-center justify-center gap-4 p-8">
      <Logo animated className="text-2xl" />
      <p role="status" className="text-sm text-muted-foreground">
        Opening conversation…
      </p>
    </main>
  );
}
