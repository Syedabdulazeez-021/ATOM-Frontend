"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Copy, Check, Download, KeyRound, ShieldCheck, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { notify } from "@/components/ui/toaster";
import { PasswordField } from "@/components/auth/field";
import { SettingsCard, } from "./settings-nav";
import { LoadingCard, SignedOutCard } from "./profile-settings";
import { auth } from "@/lib/auth";
import { refreshAccount, useAccount } from "@/lib/auth/use-account";

export function AccountSettings() {
  const router = useRouter();
  const { account, loading } = useAccount();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [pwError, setPwError] = useState<string | null>(null);
  const [pwBusy, setPwBusy] = useState(false);
  const [codes, setCodes] = useState<string[] | null>(null);
  const [codesBusy, setCodesBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [copied, setCopied] = useState(false);

  if (loading) return <LoadingCard />;
  if (!account) return <SignedOutCard />;

  async function changePassword() {
    setPwError(null);
    setPwBusy(true);
    const result = await auth.changePassword({ current, next });
    setPwBusy(false);
    if (!result.ok) {
      setPwError(result.message);
      return;
    }
    setCurrent("");
    setNext("");
    notify.success("Password changed");
  }

  async function makeCodes() {
    setCodesBusy(true);
    const result = await auth.createRecoveryCodes();
    setCodesBusy(false);
    if (result.ok) {
      setCodes(result.value);
      notify.success("New recovery codes made", "The old ones no longer work.");
    } else {
      notify.error("Couldn't make codes", result.message);
    }
  }

  function copyCodes() {
    if (!codes) return;
    void navigator.clipboard?.writeText(codes.join("\n")).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  }

  function downloadCodes() {
    if (!codes) return;
    const blob = new Blob([`ATOM recovery codes for ${account?.email}\n\n${codes.join("\n")}\n`], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "atom-recovery-codes.txt";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-4">
      <SettingsCard title="Change password" description="Pick something you don't use anywhere else.">
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            void changePassword();
          }}
        >
          <PasswordField label="Current password" autoComplete="current-password" value={current} onChange={(event) => setCurrent(event.target.value)} />
          <PasswordField
            label="New password"
            autoComplete="new-password"
            showStrength
            value={next}
            error={pwError}
            onChange={(event) => setNext(event.target.value)}
          />
          <div className="flex justify-end">
            <Button type="submit" className="h-10 px-4" disabled={pwBusy || !current || !next}>
              {pwBusy ? "Saving…" : "Change password"}
            </Button>
          </div>
        </form>
      </SettingsCard>

      <SettingsCard
        title="Recovery codes"
        description="If you ever can't open your email, a recovery code gets you back in. Each one works once. Keep them somewhere safe."
      >
        {codes ? (
          <div className="animate-rise space-y-3">
            <ul className="grid grid-cols-2 gap-2 rounded-xl border border-foreground/10 bg-background/40 p-3 font-mono text-sm">
              {codes.map((code) => (
                <li key={code} className="tracking-wider">{code}</li>
              ))}
            </ul>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" className="h-9 px-3" onClick={copyCodes}>
                {copied ? <Check className="size-4 text-chart-3" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
                {copied ? "Copied" : "Copy"}
              </Button>
              <Button variant="outline" className="h-9 px-3" onClick={downloadCodes}>
                <Download className="size-4" aria-hidden="true" /> Download
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">These are shown once. Save them before you leave this page.</p>
          </div>
        ) : (
          <Button variant="outline" className="h-10 px-4" onClick={() => void makeCodes()} disabled={codesBusy}>
            <KeyRound className="size-4" aria-hidden="true" />
            {codesBusy ? "Making codes…" : "Make recovery codes"}
          </Button>
        )}
      </SettingsCard>

      <SettingsCard title="Delete account" description="Removes your account and every conversation on this device. This can't be undone.">
        <Button variant="destructive" className="h-10 px-4" onClick={() => setConfirmDelete(true)}>
          <Trash2 className="size-4" aria-hidden="true" /> Delete my account
        </Button>
      </SettingsCard>

      <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
        <ShieldCheck className="size-3.5" aria-hidden="true" />
        Demo: your account and codes live only in this browser.
      </p>

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={(open) => {
          if (!open) {
            setConfirmDelete(false);
            setDeletePassword("");
          }
        }}
        title="Delete your account?"
        description="Everything will be removed from this browser and can't be recovered."
        confirmLabel="Delete account"
        busyLabel="Deleting…"
        danger
        onConfirm={async () => {
          const result = await auth.deleteAccount(deletePassword);
          if (!result.ok) {
            notify.error("Couldn't delete", result.message);
            return false;
          }
          await refreshAccount();
          notify.info("Your account was deleted");
          router.push("/sign-up");
        }}
      >
        <PasswordField
          label="Confirm your password"
          autoComplete="current-password"
          value={deletePassword}
          onChange={(event) => setDeletePassword(event.target.value)}
        />
      </ConfirmDialog>
    </div>
  );
}
