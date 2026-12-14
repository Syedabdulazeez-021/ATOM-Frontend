import { Suspense } from "react";
import { ConversationApp } from "@/components/atom/conversation-app";
import { ConversationLoading } from "@/components/atom/conversation-loading";

/** The chat lives here, not in the page, so it survives a change of address. */
export default function ConversationLayout({ children }: LayoutProps<"/c">) {
  return (
    <>
      <Suspense fallback={<ConversationLoading />}>
        <ConversationApp />
      </Suspense>
      {children}
    </>
  );
}
