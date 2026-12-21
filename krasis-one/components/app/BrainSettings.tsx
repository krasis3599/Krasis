"use client";

import { useEffect, useState } from "react";
import { Eye, EyeOff, KeyRound, ShieldCheck, Sparkles } from "lucide-react";
import { GlassButton } from "@/components/glass/GlassButton";
import { TextField } from "@/components/glass/Field";
import { Popover } from "@/components/glass/Popover";
import { useToast } from "@/components/glass/Toast";
import { isGeminiKey, useAI, looksLikeKey } from "@/lib/ai/key";
import { backendReady, onBackendChange, resetBrain } from "@/lib/ai/brain";
import { useMounted } from "@/lib/hooks/useMounted";
import { cn } from "@/lib/cn";

/** True once the Krasis One server says live AI is available. */
export function useServerBrain(): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let alive = true;
    void backendReady().then((r) => alive && setReady(r));
    const off = onBackendChange((r) => alive && setReady(r));
    return () => {
      alive = false;
      off();
    };
  }, []);
  return ready;
}

/** Paste / replace / remove the owner's API key. Shared by Settings and the chat header popover. */
export function BrainForm({ compact, onSaved }: { compact?: boolean; onSaved?: () => void }) {
  const mounted = useMounted();
  const { apiKey, invalid, setKey, clear } = useAI();
  const [draft, setDraft] = useState("");
  const [show, setShow] = useState(false);
  const toast = useToast();
  const connected = mounted && Boolean(apiKey) && !invalid;
  const server = useServerBrain();
  const err = draft && !looksLikeKey(draft) ? "That doesn't look like a Gemini key (starts with AQ. or AIza) or an Anthropic key (starts with sk-ant-)." : undefined;

  const save = () => {
    if (!looksLikeKey(draft)) return;
    setKey(draft);
    resetBrain();
    setDraft("");
    toast.show({ title: "Live AI is on", detail: isGeminiKey(draft) ? "Krasis One now thinks with Gemini" : "Krasis One now thinks with Claude", tone: "success" });
    onSaved?.();
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 text-12">
        <span className={cn("size-2 rounded-full", connected ? "bg-success" : mounted && invalid ? "bg-danger" : "bg-white/30")} />
        <span className="text-ink">{connected ? `Live AI · your ${isGeminiKey(apiKey) ? "Gemini" : "Claude"} key ending ${apiKey.slice(-4)}` : mounted && invalid ? "Your key was rejected — add a new one or remove it" : server ? "Live AI · Krasis One server" : "Built-in brain (scripted demo)"}</span>
      </div>
      {!compact && (
        <p className="text-12 leading-relaxed text-ink-2">
          {server ? "Live AI is already on through the Krasis One server — no key needed. Optionally use your own key instead. " : "Add a key to turn on live AI. "}
          The chat answers anything, in English, हिंदी, मराठी or Hinglish, and uses the app’s tools to read your numbers, hold tables, reply to chats and draft offers for your OK. Free, no card: a Gemini key from aistudio.google.com → Get API key. Or a Claude key from console.anthropic.com.
        </p>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
        className="space-y-2"
      >
        <TextField
          label={connected ? "Replace key" : "Gemini or Claude API key"}
          type={show ? "text" : "password"}
          autoComplete="off"
          spellCheck={false}
          placeholder="AQ.… / AIza… or sk-ant-…"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          error={err}
          leading={<KeyRound className="size-3.5 text-ink-3" />}
        />
        <div className="flex flex-wrap items-center gap-1.5">
          <GlassButton type="submit" variant="primary" size="sm" disabled={!looksLikeKey(draft)} leading={<Sparkles />}>
            {connected ? "Use this key" : "Turn on live AI"}
          </GlassButton>
          <GlassButton type="button" variant="ghost" size="sm" onClick={() => setShow((s) => !s)} leading={show ? <EyeOff /> : <Eye />}>
            {show ? "Hide" : "Show"}
          </GlassButton>
          {mounted && apiKey && (
            <GlassButton
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                clear();
                resetBrain();
                toast.show({ title: "Key removed", detail: "Back to the built-in brain" });
              }}
            >
              Remove key
            </GlassButton>
          )}
        </div>
      </form>
      <p className="flex items-start gap-1.5 text-11 leading-relaxed text-ink-3">
        <ShieldCheck className="mt-px size-3.5 shrink-0" />
        Stored only in this browser and sent only to Google’s or Anthropic’s API. A Gemini key on the free plan costs nothing; a Claude key bills your Anthropic account. Use a key you can revoke.
      </p>
    </div>
  );
}

/** Small status pill in the chat header; opens the key form. */
export function BrainBadge() {
  const mounted = useMounted();
  const own = useAI((s) => Boolean(s.apiKey) && !s.invalid);
  const server = useServerBrain();
  const live = own || server;
  const [open, setOpen] = useState(false);
  const on = mounted && live;
  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      align="end"
      className="w-80"
      trigger={
        <button
          type="button"
          className={cn(
            "flex h-7 items-center gap-1.5 rounded-full px-2.5 text-11 font-medium shadow-[inset_0_0_0_1px_rgb(var(--k1-fg)/0.1)] transition-colors hover:bg-white/[0.08]",
            on ? "text-ink" : "text-ink-2",
          )}
        >
          <span className={cn("size-1.5 rounded-full", on ? "bg-success" : "bg-white/35")} />
          {on ? "Live AI" : "Demo brain"}
        </button>
      }
    >
      <BrainForm compact onSaved={() => setOpen(false)} />
    </Popover>
  );
}
