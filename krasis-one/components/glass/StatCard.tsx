import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Glass } from "./Glass";
import { Sparkline } from "./Sparkline";

export function Delta({ value, suffix = "vs last week" }: { value: number; suffix?: string }) {
  const up = value >= 0;
  return (
    <span className={cn("k1-num inline-flex items-center gap-1 text-13 font-medium", up ? "text-success" : "text-danger")}>
      {up ? <ArrowUpRight className="size-3.5" /> : <ArrowDownRight className="size-3.5" />}
      {Math.abs(value * 100).toFixed(0)}%<span className="font-normal text-ink-2">{suffix}</span>
    </span>
  );
}

export function StatCard({
  label,
  value,
  delta,
  icon,
  spark,
  className,
}: {
  label: string;
  value: ReactNode;
  delta?: number;
  icon?: ReactNode;
  spark?: number[];
  className?: string;
}) {
  return (
    <Glass variant="regular" className={cn("p-6", className)} interactive>
      <div className="flex items-center justify-between">
        <span className="text-13 font-medium text-ink-2">{label}</span>
        {icon && <span className="text-ink-2 [&>svg]:size-4">{icon}</span>}
      </div>
      <div className="k1-display k1-num mt-3 text-32 text-ink">{value}</div>
      {delta !== undefined && <div className="mt-1.5">{<Delta value={delta} />}</div>}
      {spark && (
        <div className="mt-4 -mb-1">
          <Sparkline data={spark} label={`${label} trend`} height={44} />
        </div>
      )}
    </Glass>
  );
}
