"use client";

import { Search, X } from "lucide-react";
import { useId, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

const fieldBase =
  "glass w-full text-13 text-ink placeholder:text-ink-3 outline-none transition-[box-shadow] duration-200 focus-within:shadow-[inset_0_0_0_1px_rgb(242_104_60/0.6)]";

export function TextField({
  label,
  hint,
  error,
  leading,
  className,
  id,
  ...rest
}: InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string; error?: string; leading?: ReactNode }) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <div className={cn("w-full", className)}>
      <label htmlFor={fid} className="k1-label mb-1.5 block">
        {label}
      </label>
      <div className={cn(fieldBase, "flex h-9 items-center gap-2 px-3")} data-variant="thin" style={{ "--g-radius": "var(--k1-r-input)" } as never}>
        {leading}
        <input
          id={fid}
          aria-invalid={error ? true : undefined}
          aria-describedby={error || hint ? `${fid}-d` : undefined}
          className="h-full min-w-0 flex-1 bg-transparent outline-none placeholder:text-ink-3"
          {...rest}
        />
      </div>
      {(error || hint) && (
        <p id={`${fid}-d`} className={cn("mt-1.5 text-13", error ? "text-danger" : "text-ink-2")}>
          {error ?? hint}
        </p>
      )}
    </div>
  );
}

export function TextArea({
  label,
  className,
  id,
  ...rest
}: TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string }) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <div className={cn("w-full", className)}>
      <label htmlFor={fid} className="k1-label mb-1.5 block">
        {label}
      </label>
      <div className={cn(fieldBase, "px-3 py-2")} data-variant="thin" style={{ "--g-radius": "var(--k1-r-input)" } as never}>
        <textarea id={fid} rows={3} className="w-full resize-none bg-transparent leading-relaxed outline-none placeholder:text-ink-3" {...rest} />
      </div>
    </div>
  );
}

export function SearchField({
  value,
  onChange,
  placeholder = "Search",
  shortcut,
  className,
  label = "Search",
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  shortcut?: string;
  className?: string;
  label?: string;
}) {
  return (
    <div className={cn(fieldBase, "flex h-11 items-center gap-2 px-3.5", className)} data-variant="thin" data-shape="pill" style={{ "--g-radius": "999px" } as never}>
      <Search className="size-4 shrink-0 text-ink-2" aria-hidden="true" />
      <input
        type="search"
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="h-full min-w-0 flex-1 bg-transparent text-15 outline-none placeholder:text-ink-3 [&::-webkit-search-cancel-button]:hidden"
      />
      {value ? (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Clear search"
          className="inline-flex size-6 items-center justify-center rounded-full bg-white/[0.12] text-ink-2 hover:text-ink"
        >
          <X className="size-3.5" />
        </button>
      ) : (
        shortcut && <kbd className="rounded-md border border-hairline-2 px-1.5 py-0.5 font-sans text-12 text-ink-2">{shortcut}</kbd>
      )}
    </div>
  );
}
