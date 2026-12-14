"use client";

import { useState } from "react";
import { Pause, Play, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getSample } from "@/mocks";
import { mockEngine } from "@/mocks/engine";

/** Only shown while developing. Plays the pretend live updates again. */
export function DemoControls({
  conversationId,
  onRestart,
}: {
  conversationId: string;
  onRestart: () => void;
}) {
  const tryThis = getSample(conversationId)?.tryThis;
  const [paused, setPaused] = useState(mockEngine.isPaused);

  function togglePaused() {
    if (paused) mockEngine.play();
    else mockEngine.pause();
    setPaused(!paused);
  }

  function restart() {
    mockEngine.restart(conversationId);
    onRestart();
  }

  return (
    <section
      aria-label="Demo controls"
      className="mt-4 space-y-1.5 border-t pt-3 text-xs edge-fade-x text-muted-foreground"
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="mr-auto font-medium">Demo</span>
        <Button variant="outline" size="sm" className="h-11 lg:h-7" onClick={togglePaused}>
          {paused ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
          {paused ? "Play" : "Pause"}
        </Button>
        <Button variant="outline" size="sm" className="h-11 lg:h-7" onClick={restart}>
          <RotateCcw aria-hidden="true" />
          Restart
        </Button>
      </div>
      {tryThis && <p>To change the plan, send: {tryThis}</p>}
    </section>
  );
}
