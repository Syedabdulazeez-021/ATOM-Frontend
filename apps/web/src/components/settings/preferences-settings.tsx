"use client";

import { Monitor, MoonStar, Sparkles, Type, Send, CornerDownLeft, Command } from "lucide-react";
import { Button } from "@/components/ui/button";
import { notify } from "@/components/ui/toaster";
import { SettingsCard } from "./settings-nav";
import {
  defaultPreferences,
  resetPreferences,
  setPreferences,
  usePreferences,
  type Preferences,
} from "@/lib/preferences";
import { cn } from "@/lib/utils";

/** A row of options where exactly one is chosen, drawn as pill buttons. */
function Choice<K extends keyof Preferences>({
  label,
  description,
  name,
  value,
  options,
}: {
  label: string;
  description?: string;
  name: K;
  value: Preferences[K];
  options: { value: Preferences[K]; label: string; icon?: React.ElementType }[];
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 py-3.5 first:pt-0 last:pb-0">
      <div className="min-w-0">
        <p className="text-sm font-medium">{label}</p>
        {description && <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>}
      </div>
      <div role="group" aria-label={label} className="flex shrink-0 gap-1 rounded-xl border border-foreground/10 bg-background/30 p-1">
        {options.map((option) => {
          const Icon = option.icon;
          const active = value === option.value;
          return (
            <button
              key={String(option.value)}
              type="button"
              aria-pressed={active}
              onClick={() => setPreferences({ [name]: option.value } as Partial<Preferences>)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm transition-colors focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none",
                active ? "bg-foreground/12 text-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {Icon && <Icon className="size-3.5" aria-hidden="true" />}
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function PreferencesSettings() {
  const prefs = usePreferences();
  return (
    <div className="space-y-4">
      <SettingsCard title="Look and feel" description="These are saved on this device only.">
        <div className="divide-y divide-border">
          <Choice
            label="Text size"
            name="textSize"
            value={prefs.textSize}
            options={[
              { value: "default", label: "Default", icon: Type },
              { value: "large", label: "Large", icon: Type },
            ]}
          />
          <Choice
            label="Moving background"
            description="The drifting stars and black hole behind the app."
            name="space"
            value={prefs.space}
            options={[
              { value: "on", label: "On", icon: Sparkles },
              { value: "off", label: "Off", icon: MoonStar },
            ]}
          />
          <Choice
            label="Animations"
            description="Scroll effects and motion. 'Reduced' also follows your device setting."
            name="motion"
            value={prefs.motion}
            options={[
              { value: "system", label: "Full", icon: Monitor },
              { value: "reduce", label: "Reduced", icon: MoonStar },
            ]}
          />
        </div>
      </SettingsCard>

      <SettingsCard title="Writing" description="How the message box behaves.">
        <Choice
          label="Send a message with"
          name="sendWith"
          value={prefs.sendWith}
          options={[
            { value: "enter", label: "Enter", icon: CornerDownLeft },
            { value: "mod-enter", label: "Ctrl/⌘ + Enter", icon: Command },
          ]}
        />
        <p className="mt-2 text-xs text-muted-foreground">
          <Send className="mr-1 inline size-3" aria-hidden="true" />
          {prefs.sendWith === "enter"
            ? "Enter sends. Shift + Enter adds a new line."
            : "Ctrl or ⌘ + Enter sends. Enter adds a new line."}
        </p>
      </SettingsCard>

      <div className="flex justify-end">
        <Button
          variant="ghost"
          className="h-10 px-4 text-muted-foreground"
          onClick={() => {
            resetPreferences();
            notify.info("Preferences reset to default");
          }}
          disabled={JSON.stringify(prefs) === JSON.stringify(defaultPreferences)}
        >
          Reset to default
        </Button>
      </div>
    </div>
  );
}
