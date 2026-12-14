import { Suspense } from "react";
import { SpaceScene } from "@/components/atom/space-scene";
import { SettingsNav } from "@/components/settings/settings-nav";
import { ConversationLoading } from "@/components/atom/conversation-loading";

/** The frame around every settings page: a back link, the tabs and the panel. */
export default function SettingsLayout({ children }: LayoutProps<"/settings">) {
  return (
    <main className="relative flex flex-1 flex-col">
      <SpaceScene />
      <div className="mx-auto w-full max-w-3xl flex-1 px-4 pt-[max(1.5rem,env(safe-area-inset-top))] pb-16 sm:px-6">
        <Suspense fallback={<ConversationLoading />}>
          <SettingsNav />
          <div className="mt-6">{children}</div>
        </Suspense>
      </div>
    </main>
  );
}
