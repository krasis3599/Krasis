"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api, supabase } from "./client";

export type Channel = "email" | "whatsapp";
export type LiveBusiness = {
  id: string;
  name: string;
  role: "owner" | "staff";
  channels: { kind: Channel; display_phone: string | null; email_reply_to: string | null; email_inbound: string | null; active: boolean }[];
};
export type Me = { user: { id: string; email: string | null }; businesses: LiveBusiness[]; server: { email: boolean; emailTestMode?: boolean; emailInbound: boolean; whatsapp: boolean } };

export type LiveContact = { id: string; name: string | null; email: string | null; phone: string | null; whatsapp_opt_in: boolean };
export type LiveConversation = {
  id: string;
  channel: Channel;
  subject: string | null;
  last_message_at: string;
  last_inbound_at: string | null;
  unread: number;
  contact: LiveContact | null;
  preview: string | null;
};
export type LiveMessage = {
  id: string;
  direction: "in" | "out";
  subject: string | null;
  body: string;
  template: string | null;
  status: "queued" | "sent" | "delivered" | "read" | "failed" | "received";
  error: string | null;
  created_at: string;
};

export const WINDOW_MS = 24 * 3600_000;
export const contactLabel = (c: LiveContact | null) => c?.name || c?.email || (c?.phone ? `+${c.phone}` : "Unknown");

/** /api/me, reloadable. */
export function useMe(enabled: boolean) {
  const [me, setMe] = useState<Me | null>(null);
  const [error, setError] = useState<string | null>(null);
  const reload = useCallback(async () => {
    try {
      setMe(await api<Me>("/api/me"));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't load your account.");
    }
  }, []);
  useEffect(() => {
    if (!enabled) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void reload();
  }, [enabled, reload]);
  return { me, error, reload };
}

/** Run `load` now and whenever rows in `table` matching `filter` change (Supabase Realtime, RLS-checked). */
function useLiveQuery<T>(key: string | null, table: string, filter: string, load: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const loadRef = useRef(load);
  useEffect(() => {
    loadRef.current = load;
  });
  useEffect(() => {
    if (!key) return;
    let on = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const run = () => loadRef.current().then((d) => on && setData(d)).catch(() => undefined);
    void run();
    let cleanup: (() => void) | undefined;
    supabase().then((sb) => {
      if (!sb || !on) return;
      const ch = sb
        .channel(`${table}:${key}`)
        .on("postgres_changes", { event: "*", schema: "public", table, filter }, () => {
          clearTimeout(timer);
          timer = setTimeout(run, 150);
        })
        .subscribe();
      cleanup = () => void sb.removeChannel(ch);
    });
    return () => {
      on = false;
      clearTimeout(timer);
      cleanup?.();
    };
  }, [key, table, filter]);
  return data;
}

export function useConversations(businessId: string | null) {
  return useLiveQuery<LiveConversation[]>(businessId, "conversations", `business_id=eq.${businessId}`, async () => {
    const sb = await supabase();
    if (!sb || !businessId) return [];
    const { data, error } = await sb
      .from("conversations")
      .select("id, channel, subject, last_message_at, last_inbound_at, unread, contact:contacts ( id, name, email, phone, whatsapp_opt_in )")
      .eq("business_id", businessId)
      .order("last_message_at", { ascending: false })
      .limit(200);
    if (error) throw error;
    const rows = (data ?? []) as unknown as Omit<LiveConversation, "preview">[];
    // One small query for the latest line of each conversation.
    const ids = rows.map((r) => r.id);
    const previews = new Map<string, string>();
    if (ids.length) {
      const { data: msgs } = await sb.from("messages").select("conversation_id, body, created_at").in("conversation_id", ids.slice(0, 100)).order("created_at", { ascending: false }).limit(400);
      for (const m of (msgs ?? []) as { conversation_id: string; body: string }[]) if (!previews.has(m.conversation_id)) previews.set(m.conversation_id, m.body);
    }
    return rows.map((r) => ({ ...r, preview: previews.get(r.id) ?? null }));
  });
}

export function useMessages(conversationId: string | null) {
  return useLiveQuery<LiveMessage[]>(conversationId, "messages", `conversation_id=eq.${conversationId}`, async () => {
    const sb = await supabase();
    if (!sb || !conversationId) return [];
    const { data, error } = await sb
      .from("messages")
      .select("id, direction, subject, body, template, status, error, created_at")
      .eq("conversation_id", conversationId)
      .order("created_at", { ascending: true })
      .limit(500);
    if (error) throw error;
    return (data ?? []) as LiveMessage[];
  });
}

export type SendInput = {
  businessId: string;
  channel: Channel;
  conversationId?: string;
  to?: { name?: string; email?: string; phone?: string };
  subject?: string;
  body?: string;
  template?: { name: string; language: string; params: string[] };
  optIn?: boolean;
  attachment?: { filename: string; content: string };
};
/** `requestId` is kept by the caller until the send succeeds, so a retry never sends twice. */
export function sendLive(input: SendInput, requestId: string) {
  return api<{ ok: true; conversationId: string; messageId: string }>("/api/messages/send", { ...input, requestId });
}
