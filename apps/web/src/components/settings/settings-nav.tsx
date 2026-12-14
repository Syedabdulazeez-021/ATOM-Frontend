"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { NEW_CONVERSATION_PATH } from "@/lib/paths";
import { cn } from "@/lib/utils";

const tabs = [
  { href: "/settings", label: "Profile" },
  { href: "/settings/preferences", label: "Preferences" },
  { href: "/settings/account", label: "Account" },
];

export function SettingsNav() {
  const path = usePathname();
  return (
    <header className="space-y-5">
      <Link
        href={NEW_CONVERSATION_PATH}
        className="inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Back to ATOM
      </Link>
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <nav className="glass mt-4 inline-flex gap-1 rounded-xl border p-1" aria-label="Settings sections">
          {tabs.map((tab) => {
            const active = path === tab.href;
            return (
              <Link
                key={tab.href}
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors",
                  active ? "bg-foreground/12 text-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {tab.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}

/** A titled card that groups related settings. */
export function SettingsCard({
  title,
  description,
  children,
}: {
  title: string;
  description?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="glass-panel animate-rise rounded-2xl p-5 sm:p-6">
      <h2 className="text-base font-semibold">{title}</h2>
      {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}
