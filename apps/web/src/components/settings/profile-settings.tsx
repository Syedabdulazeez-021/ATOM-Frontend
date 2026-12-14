"use client";

import { useState } from "react";
import { BadgeCheck, MailWarning } from "lucide-react";
import { Avatar } from "@/components/atom/account-menu";
import { Button } from "@/components/ui/button";
import { notify } from "@/components/ui/toaster";
import { Field } from "@/components/auth/field";
import { SettingsCard } from "./settings-nav";
import { auth } from "@/lib/auth";
import { refreshAccount, useAccount } from "@/lib/auth/use-account";
import type { Account } from "@/lib/auth";
import Link from "next/link";
import { formatDate } from "@/lib/format";

export function ProfileSettings() {
  const { account, loading } = useAccount();
  if (loading) return <LoadingCard />;
  if (!account) return <SignedOutCard />;
  return <ProfileForm key={account.id} account={account} />;
}

function ProfileForm({ account }: { account: Account }) {
  const [name, setName] = useState(account.name);
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  const changed = name.trim() !== account.name && name.trim().length > 0;

  async function saveName() {
    setIsBusy(true);
    const result = await auth.updateProfile({ name });
    setIsBusy(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    await refreshAccount();
    notify.success("Profile saved");
  }

  return (
    <div className="space-y-4">
      <SettingsCard title="Your profile">
        <div className="flex items-center gap-4">
          <Avatar name={account.name} className="size-14 text-base" />
          <div className="min-w-0">
            <p className="truncate text-lg font-medium">{account.name}</p>
            <p className="truncate text-sm text-muted-foreground">{account.email}</p>
          </div>
        </div>
        <form
          className="mt-5 space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            void saveName();
          }}
        >
          <Field
            label="Display name"
            value={name}
            error={error}
            maxLength={60}
            onChange={(event) => {
              setName(event.target.value);
              setError(null);
            }}
            hint="What ATOM calls you in the conversation."
          />
          <div className="flex justify-end">
            <Button type="submit" className="h-10 px-4" disabled={isBusy || !changed}>
              {isBusy ? "Saving…" : "Save changes"}
            </Button>
          </div>
        </form>
      </SettingsCard>

      <SettingsCard title="Email">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm">{account.email}</p>
            {account.isEmailVerified ? (
              <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-chart-3">
                <BadgeCheck className="size-3.5" aria-hidden="true" /> Confirmed
              </p>
            ) : (
              <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-chart-4">
                <MailWarning className="size-3.5" aria-hidden="true" /> Not confirmed yet
              </p>
            )}
          </div>
          <p className="text-xs text-muted-foreground">You can change your email under the Account tab.</p>
        </div>
        <p className="mt-4 text-xs text-muted-foreground">Joined {formatDate(account.created_at)}.</p>
      </SettingsCard>
    </div>
  );
}

export function LoadingCard() {
  return (
    <div className="glass-panel h-48 animate-pulse rounded-2xl" aria-hidden="true">
      <span className="sr-only">Loading…</span>
    </div>
  );
}

export function SignedOutCard() {
  return (
    <SettingsCard title="You're signed out">
      <p className="text-sm text-muted-foreground">Sign in to see and change your account.</p>
      <Link href="/sign-in" className="mt-4 inline-flex h-10 items-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/80">
        Sign in
      </Link>
    </SettingsCard>
  );
}
