import { cn } from "@/lib/utils";

/** A box between the messages, for anything the user can look at or decide. */
export function ChatCard({
  label,
  isQuiet = false,
  children,
}: {
  /** Read aloud by screen readers. */
  label: string;
  /** Once there is nothing left to decide. */
  isQuiet?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section
      aria-label={label}
      className={cn(
        "animate-in rounded-xl border bg-card/80 px-4 text-sm transition-colors duration-500 fade-in slide-in-from-bottom-2 motion-reduce:animate-none",
        isQuiet ? "py-2" : "border-primary/50 py-4",
      )}
    >
      {children}
    </section>
  );
}
