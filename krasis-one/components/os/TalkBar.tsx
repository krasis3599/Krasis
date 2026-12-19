"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useEffect } from "react";
import { ArrowUpRight, X } from "lucide-react";
import { Glass } from "@/components/glass/Glass";
import { AgentAvatar } from "@/components/app/AgentAvatar";
import { Composer, Message } from "@/components/app/chat/ChatScreen";
import { useDemo } from "@/lib/store/demo";
import { useUI } from "@/lib/store/ui";
import { useMounted } from "@/lib/hooks/useMounted";
import { spring } from "@/lib/motion";
import { cn } from "@/lib/cn";

/**
 * The signature interaction: a floating "Talk to Krasis One" pill. Type or speak from anywhere;
 * the answer appears in a glass sheet above it.
 */
export function TalkBar({ className, hidden }: { className?: string; hidden?: boolean }) {
  const mounted = useMounted();
  const open = useUI((s) => s.talkOpen);
  const setTalk = useUI((s) => s.setTalk);
  const chat = useDemo((s) => s.chat);
  const busy = chat.some((m) => m.running);

  // Show the latest exchange (owner question + agent answer).
  const lastOwnerIdx = chat.findLastIndex((m) => m.role === "owner");
  const exchange = lastOwnerIdx >= 0 ? chat.slice(lastOwnerIdx) : [];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setTalk(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setTalk]);

  if (hidden) return null;

  return (
    <div className={cn("k1-talkbar pointer-events-none fixed inset-x-0 z-[800] flex flex-col items-center px-3", className)}>
      <AnimatePresence>
        {open && mounted && exchange.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 14, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.98 }}
            transition={spring.soft}
            className="pointer-events-auto mb-2 w-full max-w-[620px]"
          >
            <Glass variant="popover" radius={16} className="flex max-h-[min(62vh,560px)] flex-col">
              <div className="flex h-9 shrink-0 items-center gap-2 border-b border-white/[0.06] pr-1.5 pl-3">
                <span className="text-12 font-medium text-ink-2">Krasis One</span>
                <Link href="/app/chat" onClick={() => setTalk(false)} className="ml-auto flex h-6 items-center gap-1 rounded-[6px] px-2 text-12 text-ink-2 hover:bg-white/[0.07] hover:text-ink">
                  Open in Chat <ArrowUpRight className="size-3" />
                </Link>
                <button type="button" onClick={() => setTalk(false)} aria-label="Close" className="grid size-6 place-items-center rounded-[6px] text-ink-2 hover:bg-white/[0.07] hover:text-ink">
                  <X className="size-3.5" />
                </button>
              </div>
              <div className="k1-scroll min-h-0 flex-1 space-y-3 overflow-y-auto p-3">
                {exchange.map((m, i) => (
                  <Message key={m.id} m={m} last={i === exchange.length - 1} compact />
                ))}
              </div>
            </Glass>
          </motion.div>
        )}
      </AnimatePresence>
      <Glass variant="pill" radius="chip" specular className="pointer-events-auto flex w-full max-w-[560px] items-center gap-1 py-1 pr-1 pl-1.5">
        <AgentAvatar size={26} thinking={busy} />
        <Composer busy={busy} placeholder="Talk to Krasis One…" onSent={() => setTalk(true)} className="flex-1 items-center [&_textarea]:min-h-8 [&_textarea]:py-1.5" />
      </Glass>
    </div>
  );
}
