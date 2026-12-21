"use client";

import { useState } from "react";
import { Segmented } from "@/components/glass/Segmented";
import { send } from "@/lib/agent-sim/runner";
import { questionGroups } from "@/lib/agent-sim/questions";
import { cn } from "@/lib/cn";

/** One question as a tappable chip. Asking runs the built-in brain on the business's data. */
export function QuestionChip({ q, busy, onAsk, className }: { q: string; busy?: boolean; onAsk?: () => void; className?: string }) {
  return (
    <button
      type="button"
      disabled={busy}
      onClick={() => {
        onAsk?.();
        void send(q);
      }}
      className={cn(
        "h-8 shrink-0 rounded-full bg-white/[0.06] px-3 text-12 whitespace-nowrap text-ink shadow-[inset_0_0_0_1px_rgb(var(--k1-fg)/0.1),inset_0_1px_0_rgb(var(--k1-fg)/0.08)] transition-colors hover:bg-white/[0.1] focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-50",
        className,
      )}
    >
      {q}
    </button>
  );
}

/**
 * The whole menu of questions, grouped by topic. There's no free typing: the owner picks
 * a question and Krasis One answers from their own data.
 */
export function AskMenu({ busy, onAsk, className }: { busy?: boolean; onAsk?: () => void; className?: string }) {
  const [group, setGroup] = useState(questionGroups[0]!.id);
  const g = questionGroups.find((x) => x.id === group) ?? questionGroups[0]!;
  return (
    <div className={cn("flex flex-col gap-2.5", className)}>
      <div className="flex items-center justify-between gap-3 max-sm:justify-center">
        <p className="k1-label max-sm:hidden">Ask about</p>
        <Segmented size="sm" ariaLabel="Question topic" value={group} onChange={setGroup} options={questionGroups.map((x) => ({ value: x.id, label: x.label }))} />
      </div>
      <div className="flex flex-wrap gap-1.5">
        {g.questions.map((q) => (
          <QuestionChip key={q} q={q} busy={busy} onAsk={onAsk} />
        ))}
      </div>
    </div>
  );
}
