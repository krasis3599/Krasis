"use client";

import { Moon, Sun } from "lucide-react";
import { Segmented } from "@/components/glass/Segmented";
import { usePrefs } from "@/lib/store/prefs";
import { useMounted } from "@/lib/hooks/useMounted";

/** Dark / light switch. Its own file, so the real app's Settings doesn't pull in the demo screens. */
export function Appearance() {
  const mounted = useMounted();
  const theme = usePrefs((s) => s.theme);
  const set = usePrefs((s) => s.set);
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <p className="text-13 font-medium text-ink">Appearance</p>
        <p className="text-12 text-ink-2">{(mounted ? theme : "dark") === "light" ? "Light glass on white" : "Dark glass on black"}</p>
      </div>
      <Segmented
        size="sm"
        ariaLabel="Appearance"
        value={mounted ? theme : "dark"}
        onChange={(v) => set({ theme: v })}
        options={[
          { value: "dark", label: <span className="flex items-center gap-1.5"><Moon className="size-3.5" /> Dark</span> },
          { value: "light", label: <span className="flex items-center gap-1.5"><Sun className="size-3.5" /> Light</span> },
        ]}
      />
    </div>
  );
}
