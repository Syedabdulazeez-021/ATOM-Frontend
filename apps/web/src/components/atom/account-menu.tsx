"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Menu } from "@base-ui/react/menu";
import { LogOut, Settings, Sparkles, User } from "lucide-react";
import { auth } from "@/lib/auth";
import { refreshAccount, useAccount } from "@/lib/auth/use-account";
import { notify } from "@/components/ui/toaster";
import { ConfirmDialog } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

/** The person's initials, for the little round badge. */
export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

const itemStyle =
  "flex h-10 cursor-pointer items-center gap-3 rounded-lg px-2.5 text-sm outline-none select-none data-highlighted:bg-foreground/8 [&_svg]:size-4 [&_svg]:text-muted-foreground";

/** The avatar button at the bottom of the sidebar, with profile, settings and sign out. */
export function AccountMenu() {
  const router = useRouter();
  const { account } = useAccount();
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const name = account?.name ?? "You";
  const email = account?.email;

  async function signOut() {
    await auth.signOut();
    await refreshAccount();
    notify.info("Signed out");
    router.push("/sign-in");
  }

  return (
    <>
      <Menu.Root modal={false}>
        <Menu.Trigger
          className="flex w-full items-center gap-2.5 rounded-xl p-1.5 text-left transition-colors outline-none hover:bg-foreground/6 focus-visible:ring-2 focus-visible:ring-ring/50 aria-expanded:bg-foreground/8"
          aria-label="Your account"
        >
          <Avatar name={name} />
          <span className="min-w-0 flex-1 max-lg:hidden">
            <span className="block truncate text-sm font-medium">{name}</span>
            {email && <span className="block truncate text-xs text-muted-foreground">{email}</span>}
          </span>
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner side="top" align="start" sideOffset={8} className="z-50">
            <Menu.Popup className="w-60 origin-(--transform-origin) rounded-xl border bg-popover/90 p-1.5 text-popover-foreground shadow-2xl shadow-black/60 backdrop-blur-xl transition-[opacity,scale,translate] duration-200 ease-out outline-none data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:translate-y-1 data-starting-style:scale-95 data-starting-style:opacity-0">
              <div className="flex items-center gap-2.5 p-2">
                <Avatar name={name} />
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{name}</p>
                  {email && <p className="truncate text-xs text-muted-foreground">{email}</p>}
                </div>
              </div>
              <Menu.Separator className="mx-1 my-1.5 h-px bg-border" />
              <Menu.Item className={itemStyle} onClick={() => router.push("/settings")}>
                <User aria-hidden="true" /> Profile
              </Menu.Item>
              <Menu.Item className={itemStyle} onClick={() => router.push("/settings/preferences")}>
                <Settings aria-hidden="true" /> Settings
              </Menu.Item>
              <Menu.Item className={cn(itemStyle, "text-muted-foreground")} onClick={() => router.push("/settings/account")}>
                <Sparkles aria-hidden="true" /> Recovery codes
              </Menu.Item>
              <Menu.Separator className="mx-1 my-1.5 h-px bg-border" />
              <Menu.Item className={cn(itemStyle, "data-highlighted:bg-destructive/10 data-highlighted:text-destructive [&_svg]:data-highlighted:text-destructive")} onClick={() => setConfirmSignOut(true)}>
                <LogOut aria-hidden="true" /> Sign out
              </Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
      <ConfirmDialog
        open={confirmSignOut}
        onOpenChange={setConfirmSignOut}
        title="Sign out?"
        description="You can sign back in any time. Your conversations stay saved."
        confirmLabel="Sign out"
        busyLabel="Signing out…"
        onConfirm={signOut}
      />
    </>
  );
}

export function Avatar({ name, className }: { name: string; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid size-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-foreground/90 to-foreground/55 text-xs font-semibold text-background",
        className,
      )}
    >
      {initials(name)}
    </span>
  );
}
