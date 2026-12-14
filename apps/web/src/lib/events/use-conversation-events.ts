"use client";

import { useEffect, useReducer, useState } from "react";
import type { ConversationDetail } from "@atom/contracts";
import { engine } from "@/lib/engine";
import { applyEvent, createState } from "@/lib/events/reducer";

/** Starts from the saved conversation, then applies live updates to it. */
export function useConversationEvents(detail: ConversationDetail, conversationId: string | null) {
  const [state, dispatch] = useReducer(applyEvent, null, () => createState(detail));
  const [isConnected, setIsConnected] = useState(true);
  useEffect(() => {
    if (!conversationId) return;
    return engine.subscribeToEvents(conversationId, dispatch, setIsConnected);
  }, [conversationId]);
  return { state, isConnected };
}
