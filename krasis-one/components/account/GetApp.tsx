"use client";

import { CheckCircle2, Download, MonitorSmartphone, PlusSquare, Share } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { GlassButton } from "@/components/glass/GlassButton";
import { useInstall, type Platform } from "@/lib/install";

function Steps({ items }: { items: ReactNode[] }) {
  return (
    <ol className="mt-4 space-y-3">
      {items.map((it, i) => (
        <li key={i} className="flex gap-3 text-14 text-ink-2">
          <span className="k1-num grid size-6 shrink-0 place-items-center rounded-full bg-white/[0.08] text-12 font-semibold text-ink">{i + 1}</span>
          <span className="pt-0.5">{it}</span>
        </li>
      ))}
    </ol>
  );
}

const B = ({ children }: { children: ReactNode }) => <b className="font-medium text-ink">{children}</b>;

const manual: Record<Platform, { title: string; steps: ReactNode[] }> = {
  "mac-safari": {
    title: "Add Krasis One to your Dock",
    steps: [
      <>
        In Safari’s menu bar, choose <B>File</B> → <B>Add to Dock…</B>
      </>,
      <>
        Click <B>Add</B>. Krasis One appears in your Dock and Launchpad, and opens in its own window.
      </>,
    ],
  },
  "mac-other": {
    title: "Install Krasis One on your Mac",
    steps: [
      <>
        In Chrome or Edge, click the <B>install icon</B> at the right end of the address bar (a screen with a down arrow).
      </>,
      <>
        Click <B>Install</B>. It opens in its own window and stays in your Dock and Launchpad.
      </>,
    ],
  },
  windows: {
    title: "Install Krasis One on your PC",
    steps: [
      <>
        In Edge or Chrome, click the <B>install icon</B> at the right end of the address bar.
      </>,
      <>
        Click <B>Install</B>. It gets a Start menu and taskbar icon and opens in its own window.
      </>,
    ],
  },
  iphone: {
    title: "Add Krasis One to your Home Screen",
    steps: [
      <>
        Open this page in <B>Safari</B>, then tap <Share className="inline size-4 align-[-3px]" /> <B>Share</B>.
      </>,
      <>
        Tap <PlusSquare className="inline size-4 align-[-3px]" /> <B>Add to Home Screen</B>, then <B>Add</B>.
      </>,
      <>Open Krasis One from your Home Screen. Notifications from Krasis only work from there.</>,
    ],
  },
  android: {
    title: "Install Krasis One on your phone",
    steps: [
      <>
        In Chrome, tap the menu <B>⋮</B> → <B>Install app</B> (or <B>Add to Home screen</B>).
      </>,
      <>
        Tap <B>Install</B>. It appears with your other apps.
      </>,
    ],
  },
  other: {
    title: "Install Krasis One",
    steps: [
      <>
        Open this page in <B>Chrome</B>, <B>Edge</B> or <B>Safari</B>.
      </>,
      <>Use the browser’s Install / Add to Dock / Add to Home Screen option.</>,
    ],
  },
};

/** Device-aware install instructions, with a one-tap button where the browser allows it. */
export function GetApp() {
  const { canPrompt, install, installed, platform } = useInstall();
  if (installed)
    return (
      <div className="p-6 text-center">
        <CheckCircle2 className="mx-auto size-8 text-success" strokeWidth={1.7} />
        <p className="mt-3 text-17 font-medium text-ink">You’re using the app</p>
        <p className="mt-1 text-13 text-ink-2">Krasis One is installed on this device.</p>
        <Link href="/app/home" className="mt-5 inline-flex h-10 items-center rounded-full bg-accent px-5 text-14 font-medium text-accent-ink hover:brightness-105">
          Open Krasis One
        </Link>
      </div>
    );
  const m = manual[platform];
  return (
    <div className="p-6">
      <MonitorSmartphone className="size-6 text-accent-text" strokeWidth={1.7} />
      <h1 className="mt-3 text-20 font-semibold text-ink">{canPrompt ? "Install Krasis One" : m.title}</h1>
      <p className="mt-1 text-13 text-ink-2">Its own icon and window, no app store, nothing to update: it’s always the latest version.</p>
      {canPrompt ? (
        <>
          <GlassButton className="mt-5 w-full" variant="primary" size="lg" leading={<Download />} onClick={() => void install()}>
            Install Krasis One
          </GlassButton>
          <p className="mt-3 text-12 text-ink-3">Your browser asks once to confirm. That’s it.</p>
        </>
      ) : (
        <Steps items={m.steps} />
      )}
      <Link href="/app/home" className="mt-6 block text-center text-13 text-ink-3 hover:text-ink-2 hover:underline">
        Or keep using it in the browser
      </Link>
    </div>
  );
}
