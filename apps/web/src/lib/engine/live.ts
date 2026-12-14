/**
 * The real engine and Supabase Realtime. NOT TRIED YET: neither exists so far.
 * Used when NEXT_PUBLIC_USE_MOCKS=false. See the README for what it expects.
 */
import type { Event } from "@atom/contracts";
import { getSupabase } from "@/lib/supabase/client";
import * as http from "./http";
import type { Engine } from "./types";

export const liveEngine: Engine = {
  listConversations: http.getConversations,
  loadConversation: http.getConversation,
  createConversation: http.postConversation,
  renameConversation: http.patchConversationTitle,
  deleteConversation: http.deleteConversation,
  isExample: () => false,
  sendMessage: http.postMessage,
  approvePlan: (plan, tasks) => http.postPlanApproval(plan.id, tasks),
  cancelPlan: (plan) => http.postPlanCancellation(plan.id),
  correctUnderstanding: http.postCorrection,
  respondToFinding: (_conversationId, findingId, choice) =>
    http.postFindingChoice(findingId, choice),

  /** Needs an `events` table with one row per event, and Realtime turned on for it. */
  subscribeToEvents(conversationId, onEvent, onConnectionChange) {
    const supabase = getSupabase();
    if (!supabase) {
      onConnectionChange(false);
      return () => {};
    }

    let isOpen = true;
    const channel = supabase
      .channel(`events-${conversationId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "events",
          filter: `conversation_id=eq.${conversationId}`,
        },
        (change) => onEvent(change.new as Event),
      )
      .subscribe(async (status) => {
        if (!isOpen) return;
        onConnectionChange(status === "SUBSCRIBED");
        if (status !== "SUBSCRIBED") return;
        // Catch up on anything that happened before the channel opened, or while
        // it was down. The reducer skips events it has already seen.
        const { data } = await supabase
          .from("events")
          .select("*")
          .eq("conversation_id", conversationId)
          .order("created_at");
        if (isOpen) data?.forEach((event) => onEvent(event as Event));
      });

    return () => {
      isOpen = false;
      void supabase.removeChannel(channel);
    };
  },
};
