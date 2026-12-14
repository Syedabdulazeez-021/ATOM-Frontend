import { useState } from "react";

/** Runs something that can fail, and remembers whether it is busy or went wrong. */
export function useAction() {
  const [status, setStatus] = useState<"idle" | "busy" | "failed">("idle");

  async function run(work: () => Promise<void>): Promise<boolean> {
    setStatus("busy");
    try {
      await work();
      setStatus("idle");
      return true;
    } catch {
      setStatus("failed");
      return false;
    }
  }

  return {
    run,
    isBusy: status === "busy",
    /** Put this near the button. The button itself is how to try again. */
    problem: status === "failed" && (
      <p role="alert" className="mt-2 text-sm text-destructive">
        That didn&apos;t work. Check your connection and try again.
      </p>
    ),
  };
}
