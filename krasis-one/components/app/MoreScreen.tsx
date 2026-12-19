"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Page, ScreenHeader } from "@/components/app/ui";
import { WorkspaceSwitcher, useCounts } from "@/components/os/Sidebar";
import { groupLabel, groups, sections } from "@/lib/nav";
import { num } from "@/lib/format/money";

/** Phone: every section as a grouped glass list. */
export function MoreScreen() {
  const counts = useCounts();
  return (
    <Page>
      <ScreenHeader title="More" />
      <div className="k1-surface mb-4 p-1.5">
        <WorkspaceSwitcher />
      </div>
      {groups.map((g) => (
        <section key={g} className="mb-4">
          <p className="k1-label mb-1.5 px-1">{groupLabel[g]}</p>
          <div className="k1-surface divide-y divide-white/[0.06] overflow-hidden">
            {sections
              .filter((s) => s.group === g)
              .map((s) => {
                const Icon = s.icon;
                return (
                  <Link key={s.id} href={`/app/${s.id}`} className="k1-row flex h-11 items-center gap-3 px-3 text-14 text-ink">
                    <Icon className="size-4 text-ink-2" strokeWidth={1.6} />
                    <span className="flex-1">{s.label}</span>
                    {counts[s.id] !== undefined && <span className="k1-num text-13 text-ink-3">{num(counts[s.id]!)}</span>}
                    <ChevronRight className="size-4 text-ink-3" />
                  </Link>
                );
              })}
          </div>
        </section>
      ))}
    </Page>
  );
}
