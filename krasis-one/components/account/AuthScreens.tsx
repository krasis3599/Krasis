"use client";

import { AnimatePresence, motion, useAnimate, useReducedMotion } from "motion/react";
import { useEffect, useId, useRef, useState, type FormEvent, type ComponentPropsWithRef, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, Check, Eye, EyeOff, FileText, KeyRound, LockKeyhole, ShieldCheck, Ticket, User } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { Glass } from "@/components/glass/Glass";
import { GlassButton } from "@/components/glass/GlassButton";
import { ApiError } from "@/lib/live/client";
import { passwordHints, strength, type AccountInfo, type BrandInfo } from "@/lib/live/account";
import { spring } from "@/lib/motion";
import { LEGAL_VERSION } from "@/lib/plans";
import { cn } from "@/lib/cn";

/* ── Shared pieces ─────────────────────────────────────────────────────────────────── */

/** The full-screen frame every sign-in step sits in: logo, one glass card, a quiet footer. */
export function AuthFrame({ children, badge, footer }: { children: ReactNode; badge?: string; footer?: ReactNode }) {
  const reduce = useReducedMotion();
  return (
    <div className="k1-scroll fixed inset-0 overflow-y-auto">
      <div className="flex min-h-full flex-col items-center justify-center px-5 pt-[max(32px,env(safe-area-inset-top))] pb-[max(24px,env(safe-area-inset-bottom))]">
        <motion.div
          initial={reduce ? { opacity: 0 } : { opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...spring.gentle, delay: 0.05 }}
          className="mb-7 flex items-center gap-2.5"
        >
          <Logo className="h-9" priority />
          {badge && <span className="rounded-full bg-white/[0.07] px-2 py-0.5 text-11 font-semibold tracking-[0.06em] text-ink-2 uppercase shadow-[inset_0_0_0_1px_rgb(var(--k1-fg)/0.1)]">{badge}</span>}
        </motion.div>
        <motion.div
          initial={reduce ? { opacity: 0 } : { opacity: 0, y: 28, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={spring.gentle}
          className="w-full max-w-[400px]"
        >
          <Glass variant="window" radius={20} legible className="w-full overflow-hidden">
            <AnimatePresence mode="wait" initial={false}>
              {children}
            </AnimatePresence>
          </Glass>
        </motion.div>
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ ...spring.gentle, delay: 0.35 }} className="mt-6 max-w-[400px] text-center text-12 text-ink-3">
          {footer ?? (
            <>
              <LockKeyhole className="mr-1 inline size-3 align-[-1px]" />
              Your password is sent only over an encrypted connection. Krasis will never ask you for it.
              <span className="mt-2 block">
                <a href="/legal/terms" target="_blank" rel="noopener" className="hover:text-ink-2 hover:underline">
                  Terms
                </a>
                {" · "}
                <a href="/legal/privacy" target="_blank" rel="noopener" className="hover:text-ink-2 hover:underline">
                  Privacy policy
                </a>
                {" · "}
                <a href="/download" className="hover:text-ink-2 hover:underline">
                  Get the app
                </a>
              </span>
            </>
          )}
        </motion.div>
      </div>
    </div>
  );
}

/** One step inside the card: slides in from the right and out to the left. */
export function Step({ id, children }: { id: string; children: ReactNode }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      key={id}
      initial={reduce ? { opacity: 0 } : { opacity: 0, x: 24 }}
      animate={{ opacity: 1, x: 0 }}
      exit={reduce ? { opacity: 0 } : { opacity: 0, x: -24 }}
      transition={spring.soft}
      className="p-6 sm:p-7"
    >
      {children}
    </motion.div>
  );
}

/** Children appear one after another (fade, rise, sharpen). */
function Rise({ i, children, className }: { i: number; children: ReactNode; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: 10, filter: "blur(4px)" }}
      animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      transition={{ ...spring.soft, delay: 0.08 + i * 0.05 }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

function Field({
  label,
  icon,
  trailing,
  error,
  className,
  ...rest
}: ComponentPropsWithRef<"input"> & { label: string; icon?: ReactNode; trailing?: ReactNode; error?: boolean }) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="k1-label mb-1.5 block">
        {label}
      </label>
      <div
        className={cn(
          "glass flex h-11 items-center gap-2.5 px-3.5 text-14 text-ink transition-[box-shadow] duration-200 focus-within:shadow-[inset_0_0_0_1px_rgb(242_104_60/0.7)]",
          error && "shadow-[inset_0_0_0_1px_rgb(227_138_121/0.7)]",
        )}
        data-variant="thin"
        style={{ "--g-radius": "12px" } as never}
      >
        {icon && <span className="text-ink-3 [&_svg]:size-4">{icon}</span>}
        <input id={id} className="h-full min-w-0 flex-1 bg-transparent outline-none placeholder:text-ink-3" aria-invalid={error || undefined} {...rest} />
        {trailing}
      </div>
    </div>
  );
}

function PasswordField(props: Omit<ComponentPropsWithRef<"input">, "type"> & { label: string; error?: boolean }) {
  const [show, setShow] = useState(false);
  return (
    <Field
      {...props}
      type={show ? "text" : "password"}
      icon={<KeyRound />}
      autoCapitalize="none"
      autoCorrect="off"
      spellCheck={false}
      trailing={
        <button type="button" onClick={() => setShow((s) => !s)} className="-mr-1.5 grid size-8 place-items-center rounded-full text-ink-3 hover:bg-white/[0.07] hover:text-ink" aria-label={show ? "Hide password" : "Show password"} aria-pressed={show}>
          {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
        </button>
      }
    />
  );
}

/** The error line under a form; the card shakes when it changes. */
function useShake() {
  const [scope, animate] = useAnimate<HTMLFormElement>();
  const reduce = useReducedMotion();
  return {
    scope,
    shake: () => {
      if (!reduce && scope.current) void animate(scope.current, { x: [0, -10, 9, -6, 4, 0] }, { duration: 0.42, ease: [0.36, 0.07, 0.19, 0.97] });
    },
  };
}

function Problem({ text }: { text: string | null }) {
  return (
    <AnimatePresence initial={false}>
      {text && (
        <motion.p
          key={text}
          role="alert"
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          exit={{ opacity: 0, height: 0 }}
          transition={spring.soft}
          className="overflow-hidden text-13 text-danger"
        >
          <span className="block pt-3">{text}</span>
        </motion.p>
      )}
    </AnimatePresence>
  );
}

const message = (e: unknown) => (e instanceof ApiError ? e.message : "Something went wrong. Try again.");

/* ── Sign in ───────────────────────────────────────────────────────────────────────── */

export function SignInStep({
  onSignIn,
  onJoin,
  notice,
  title = "Welcome back",
  sub = "Sign in with the username and password Krasis gave you.",
}: {
  onSignIn: (username: string, password: string) => Promise<void>;
  onJoin?: () => void;
  notice?: string;
  title?: string;
  sub?: string;
}) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(notice ?? null);
  const { scope, shake } = useShake();
  const pwRef = useRef<HTMLInputElement>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (!username.trim() || !password) {
      setProblem("Enter your username and password.");
      shake();
      return;
    }
    setBusy(true);
    setProblem(null);
    try {
      await onSignIn(username.trim().toLowerCase(), password);
    } catch (err) {
      setProblem(message(err));
      setPassword("");
      shake();
      pwRef.current?.focus();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Step id="sign-in">
      <form ref={scope} onSubmit={submit} noValidate>
        <Rise i={0}>
          <h1 className="k1-serif text-[34px] leading-[1.05] text-ink">{title}</h1>
          <p className="mt-2 text-13 text-ink-2">{sub}</p>
        </Rise>
        <Rise i={1} className="mt-6">
          <Field
            label="Username"
            name="username"
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            inputMode="email"
            maxLength={64}
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            icon={<span className="text-14 font-medium">@</span>}
            autoFocus
            error={Boolean(problem)}
          />
        </Rise>
        <Rise i={2} className="mt-3.5">
          <PasswordField ref={pwRef} label="Password" name="password" autoComplete="current-password" maxLength={256} value={password} onChange={(e) => setPassword(e.target.value)} error={Boolean(problem)} />
        </Rise>
        <Problem text={problem} />
        <Rise i={3} className="mt-6">
          <GlassButton type="submit" variant="primary" size="lg" wide className="w-full" loading={busy} trailing={busy ? undefined : <ArrowRight />}>
            Sign in
          </GlassButton>
        </Rise>
        <Rise i={4}>
          <p className="mt-5 text-center text-12 text-ink-3">
            Accounts are set up by Krasis. Forgot your password? Ask Krasis to reset it.
          </p>
          {onJoin && (
            <p className="mt-2 text-center text-12">
              <button type="button" onClick={onJoin} className="text-accent-text hover:underline">
                Joining your team? Use an invite code
              </button>
            </p>
          )}
        </Rise>
      </form>
    </Step>
  );
}

/* ── Two-step code ─────────────────────────────────────────────────────────────────── */

export function CodeStep({ onVerify, onCancel }: { onVerify: (code: string) => Promise<void>; onCancel: () => void }) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const { scope, shake } = useShake();
  const sent = useRef("");

  const submit = async (value = code) => {
    if (busy || value.length !== 6 || sent.current === value) return;
    sent.current = value;
    setBusy(true);
    setProblem(null);
    try {
      await onVerify(value);
    } catch (err) {
      setProblem(message(err));
      setCode("");
      sent.current = "";
      shake();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Step id="code">
      <form
        ref={scope}
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
        noValidate
      >
        <Rise i={0}>
          <span className="mb-4 grid size-11 place-items-center rounded-full bg-accent/15 text-accent-text">
            <ShieldCheck className="size-5" />
          </span>
          <h1 className="k1-serif text-[30px] leading-[1.05] text-ink">Two-step sign-in</h1>
          <p className="mt-2 text-13 text-ink-2">Enter the 6-digit code from your authenticator app.</p>
        </Rise>
        <Rise i={1} className="mt-6">
          <CodeBoxes
            value={code}
            onChange={(v) => {
              setCode(v);
              if (v.length === 6) void submit(v);
            }}
            error={Boolean(problem)}
          />
        </Rise>
        <Problem text={problem} />
        <Rise i={2} className="mt-6 flex gap-2">
          <GlassButton variant="ghost" size="lg" onClick={onCancel}>
            Back
          </GlassButton>
          <GlassButton type="submit" variant="primary" size="lg" wide className="flex-1" loading={busy} disabled={code.length !== 6}>
            Confirm
          </GlassButton>
        </Rise>
      </form>
    </Step>
  );
}

/** Six boxes over one real input, so paste and one-time-code autofill both work. */
export function CodeBoxes({ value, onChange, error }: { value: string; onChange: (v: string) => void; error?: boolean }) {
  const ref = useRef<HTMLInputElement>(null);
  const [focused, setFocused] = useState(false);
  useEffect(() => ref.current?.focus(), []);
  return (
    <label className="relative block cursor-text">
      <span className="sr-only">Six-digit code</span>
      <input
        ref={ref}
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 6))}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]*"
        maxLength={6}
        className="absolute inset-0 z-10 w-full cursor-text opacity-0"
        aria-invalid={error || undefined}
      />
      <span className="grid grid-cols-6 gap-2" aria-hidden="true">
        {Array.from({ length: 6 }, (_, i) => {
          const ch = value[i];
          const current = focused && i === Math.min(value.length, 5);
          return (
            <span
              key={i}
              className={cn(
                "k1-num grid h-13 place-items-center rounded-[12px] bg-white/[0.05] text-[22px] font-medium text-ink shadow-[inset_0_0_0_1px_rgb(var(--k1-fg)/0.1)] transition-shadow duration-200",
                current && "shadow-[inset_0_0_0_1.5px_rgb(242_104_60/0.8)]",
                error && "shadow-[inset_0_0_0_1px_rgb(227_138_121/0.6)]",
              )}
            >
              <AnimatePresence initial={false}>
                {ch && (
                  <motion.span key={ch + i} initial={{ opacity: 0, y: 6, scale: 0.8 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={spring.liquid}>
                    {ch}
                  </motion.span>
                )}
              </AnimatePresence>
            </span>
          );
        })}
      </span>
    </label>
  );
}

/* ── Set your own password ─────────────────────────────────────────────────────────── */

export function SetPasswordStep({
  account,
  business,
  needCurrent,
  onSave,
  onCancel,
  title = "Make it yours",
  sub = "The password Krasis gave you only works once. Choose your own to finish setting up — nobody at Krasis will know it.",
}: {
  account: AccountInfo;
  business: BrandInfo | null;
  needCurrent?: boolean;
  onSave: (next: string, current?: string) => Promise<void>;
  onCancel?: () => void;
  title?: string;
  sub?: string;
}) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const { scope, shake } = useShake();
  const avoid = [account.username, business?.name ?? "", ...(business?.name.split(/\s+/) ?? [])];
  const hints = passwordHints(next, avoid);
  const score = strength(next);
  const matches = next.length > 0 && next === again;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (needCurrent && !current) return (setProblem("Enter your current password."), shake());
    if (!hints.every((h) => h.ok)) return (setProblem("Your new password doesn't meet the rules yet."), shake());
    if (!matches) return (setProblem("The two new passwords don't match."), shake());
    setBusy(true);
    setProblem(null);
    try {
      await onSave(next, needCurrent ? current : undefined);
      setDone(true);
    } catch (err) {
      setProblem(message(err));
      shake();
    } finally {
      setBusy(false);
    }
  };

  const meter = ["Too short", "Weak", "Okay", "Strong", "Very strong"][score];
  return (
    <Step id="set-password">
      <form ref={scope} onSubmit={submit} noValidate>
        {/* Lets password managers save the new password against the right username. */}
        <input type="text" name="username" autoComplete="username" value={account.username} readOnly hidden />
        <Rise i={0}>
          <h1 className="k1-serif text-[32px] leading-[1.05] text-ink">{title}</h1>
          <p className="mt-2 text-13 text-ink-2">{sub}</p>
        </Rise>
        {needCurrent && (
          <Rise i={1} className="mt-6">
            <PasswordField label="Current password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} maxLength={256} />
          </Rise>
        )}
        <Rise i={2} className={needCurrent ? "mt-3.5" : "mt-6"}>
          <PasswordField label="New password" name="new-password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} maxLength={128} autoFocus={!needCurrent} />
          <div className="mt-2.5 flex items-center gap-2" aria-live="polite">
            <div className="grid flex-1 grid-cols-4 gap-1" aria-hidden="true">
              {[1, 2, 3, 4].map((n) => (
                <span key={n} className="h-1 overflow-hidden rounded-full bg-white/[0.08]">
                  <motion.span
                    className={cn("block h-full rounded-full", score >= 3 ? "bg-success" : score === 2 ? "bg-warning" : "bg-danger")}
                    initial={false}
                    animate={{ scaleX: score >= n ? 1 : 0 }}
                    style={{ originX: 0 }}
                    transition={spring.snappy}
                  />
                </span>
              ))}
            </div>
            <span className="w-20 text-right text-12 text-ink-2">{next ? meter : ""}</span>
          </div>
        </Rise>
        <Rise i={3} className="mt-3.5">
          <PasswordField label="Type it again" name="confirm-password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} maxLength={128} />
        </Rise>
        <Rise i={4}>
          <ul className="mt-4 grid gap-1.5 text-12">
            {[...hints, { ok: matches, label: "Both match" }].map((h) => (
              <li key={h.label} className={cn("flex items-center gap-2 transition-colors duration-200", h.ok ? "text-ink" : "text-ink-3")}>
                <motion.span
                  className={cn("grid size-4 place-items-center rounded-full", h.ok ? "bg-success text-[#0a0a0b]" : "shadow-[inset_0_0_0_1px_rgb(var(--k1-fg)/0.2)]")}
                  animate={{ scale: h.ok ? [1, 1.25, 1] : 1 }}
                  transition={spring.liquid}
                >
                  {h.ok && <Check className="size-3" strokeWidth={3} />}
                </motion.span>
                {h.label}
              </li>
            ))}
          </ul>
          <p className="mt-3 text-12 text-ink-3">A short sentence you&apos;ll remember is best, like “chai at 4 on the terrace”. We also check it hasn&apos;t leaked in a known breach.</p>
        </Rise>
        <Problem text={problem} />
        <Rise i={5} className="mt-6 flex gap-2">
          {onCancel && (
            <GlassButton variant="ghost" size="lg" onClick={onCancel}>
              {needCurrent ? "Cancel" : "Sign out"}
            </GlassButton>
          )}
          <GlassButton type="submit" variant="primary" size="lg" wide className="flex-1" loading={busy} success={done}>
            Save password
          </GlassButton>
        </Rise>
      </form>
    </Step>
  );
}

/** A centered message inside the card (loading, offline). */
export function NoteStep({ id, title, text, action }: { id: string; title: string; text?: string; action?: ReactNode }) {
  return (
    <Step id={id}>
      <div className="py-4 text-center">
        <p className="k1-serif text-[26px] text-ink">{title}</p>
        {text && <p className="mt-2 text-13 text-ink-2">{text}</p>}
        {action && <div className="mt-5 flex justify-center">{action}</div>}
      </div>
    </Step>
  );
}

/* ── Terms and privacy ─────────────────────────────────────────────────────────────── */

/** A round tick that springs in; the whole row is the control. */
function Tick({ on }: { on: boolean }) {
  return (
    <span className={cn("grid size-5 shrink-0 place-items-center rounded-full transition-colors duration-200", on ? "bg-accent text-accent-ink" : "shadow-[inset_0_0_0_1.5px_rgb(var(--k1-fg)/0.28)]")}>
      <AnimatePresence initial={false}>
        {on && (
          <motion.span key="t" initial={{ scale: 0.3, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.3, opacity: 0 }} transition={spring.liquid}>
            <Check className="size-3" strokeWidth={3.2} />
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
}

function AgreeRow({ on, onToggle, children }: { on: boolean; onToggle: () => void; children: ReactNode }) {
  return (
    <div className={cn("flex items-start gap-3 rounded-[12px] px-3.5 py-3 transition-[background-color,box-shadow] duration-200", on ? "bg-accent/[0.08] shadow-[inset_0_0_0_1px_rgb(242_104_60/0.35)]" : "bg-white/[0.04] shadow-[inset_0_0_0_1px_rgb(var(--k1-fg)/0.08)]")}>
      <button type="button" role="checkbox" aria-checked={on} onClick={onToggle} className="mt-px rounded-full outline-offset-2">
        <Tick on={on} />
        <span className="sr-only">Agree</span>
      </button>
      <div className="min-w-0 flex-1 text-13 text-ink-2">{children}</div>
    </div>
  );
}

const DocLink = ({ slug, children }: { slug: "terms" | "privacy"; children: ReactNode }) => (
  <a href={`/legal/${slug}`} target="_blank" rel="noopener" className="font-medium text-accent-text hover:underline">
    {children}
  </a>
);

/** Shown before anything else on first sign-in, and again whenever either document changes. */
export function AcceptStep({
  versions,
  again,
  onAccept,
  onCancel,
}: {
  versions: { terms: string; privacy: string };
  again: boolean;
  onAccept: (v: { terms: string; privacy: string }) => Promise<void>;
  onCancel: () => void;
}) {
  const [terms, setTerms] = useState(false);
  const [privacy, setPrivacy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const { scope, shake } = useShake();

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (!terms || !privacy) return (setProblem("Tick both to continue."), shake());
    setBusy(true);
    setProblem(null);
    try {
      await onAccept(versions);
    } catch (err) {
      setProblem(message(err));
      shake();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Step id="accept">
      <form ref={scope} onSubmit={submit} noValidate>
        <Rise i={0}>
          <span className="grid size-10 place-items-center rounded-[12px] bg-white/[0.06] text-ink-2 shadow-[inset_0_0_0_1px_rgb(var(--k1-fg)/0.1)]">
            <FileText className="size-5" />
          </span>
          <h1 className="k1-serif mt-4 text-[32px] leading-[1.05] text-ink">{again ? "We've updated our terms" : "Before you start"}</h1>
          <p className="mt-2 text-13 text-ink-2">
            {again
              ? "Please read what changed and agree to continue. Nothing else changes about your account."
              : "Please read how Krasis One works and how we look after your data and your customers' data."}
          </p>
        </Rise>
        <Rise i={1} className="mt-5 grid gap-2">
          <AgreeRow on={terms} onToggle={() => setTerms((v) => !v)}>
            I agree to the <DocLink slug="terms">Terms and Conditions</DocLink>.
            <span className="mt-0.5 block text-11 text-ink-3">Version {versions.terms}</span>
          </AgreeRow>
          <AgreeRow on={privacy} onToggle={() => setPrivacy((v) => !v)}>
            I have read the <DocLink slug="privacy">Privacy Policy</DocLink>.
            <span className="mt-0.5 block text-11 text-ink-3">Version {versions.privacy}</span>
          </AgreeRow>
        </Rise>
        <Problem text={problem} />
        <Rise i={2} className="mt-6 flex gap-2">
          <GlassButton variant="ghost" size="lg" onClick={onCancel}>
            Sign out
          </GlassButton>
          <GlassButton type="submit" variant="primary" size="lg" wide className="flex-1" loading={busy} disabled={!terms || !privacy} trailing={busy ? undefined : <ArrowRight />}>
            Agree and continue
          </GlassButton>
        </Rise>
        <Rise i={3}>
          <p className="mt-4 text-center text-11 text-ink-3">We keep a record of the date and version you agreed to.</p>
        </Rise>
      </form>
    </Step>
  );
}

/* ── Join a team with the owner's invite code ──────────────────────────────────────── */

/** Formats as XXXX-XXXX-XXXX-XXXX while typing, using only the letters codes are made of. */
export function formatInvite(raw: string) {
  const clean = raw.toUpperCase().replace(/[^A-HJ-NP-Z2-9]/g, "").slice(0, 16);
  return clean.replace(/(.{4})(?=.)/g, "$1-");
}

export function JoinStep({
  onJoin,
  onBack,
}: {
  onJoin: (b: { code: string; username: string; displayName: string; password: string; terms: string; privacy: string }) => Promise<void>;
  onBack: () => void;
}) {
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [next, setNext] = useState("");
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const { scope, shake } = useShake();
  const hints = passwordHints(next, [username]);
  const score = strength(next);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (code.length !== 19) return (setProblem("Enter the full 16-character code from your owner."), shake());
    if (!name.trim()) return (setProblem("Enter your name."), shake());
    if (!/^[a-z0-9._-]{3,32}$/.test(username)) return (setProblem("Usernames are 3–32 letters, numbers, dots, dashes or underscores."), shake());
    if (!hints.every((h) => h.ok)) return (setProblem("Your password doesn't meet the rules yet."), shake());
    if (!agree) return (setProblem("Agree to the terms and privacy policy to continue."), shake());
    setBusy(true);
    setProblem(null);
    try {
      await onJoin({ code, username, displayName: name.trim(), password: next, terms: LEGAL_VERSION, privacy: LEGAL_VERSION });
    } catch (err) {
      setProblem(message(err));
      shake();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Step id="join">
      <form ref={scope} onSubmit={submit} noValidate>
        <Rise i={0}>
          <h1 className="k1-serif text-[32px] leading-[1.05] text-ink">Join your team</h1>
          <p className="mt-2 text-13 text-ink-2">Your owner gave you a one-time invite code. It works once and expires.</p>
        </Rise>
        <Rise i={1} className="mt-5">
          <Field
            label="Invite code"
            value={code}
            onChange={(e) => setCode(formatInvite(e.target.value))}
            placeholder="XXXX-XXXX-XXXX-XXXX"
            autoCapitalize="characters"
            autoCorrect="off"
            spellCheck={false}
            autoComplete="one-time-code"
            icon={<Ticket />}
            className="[&_input]:font-mono [&_input]:tracking-[0.08em]"
            autoFocus
          />
        </Rise>
        <Rise i={2} className="mt-3.5">
          <Field label="Your name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} autoComplete="name" icon={<User />} />
        </Rise>
        <Rise i={3} className="mt-3.5">
          <Field
            label="Choose a username"
            value={username}
            onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/\s/g, ""))}
            maxLength={32}
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            icon={<span className="text-14 font-medium">@</span>}
          />
        </Rise>
        <Rise i={4} className="mt-3.5">
          <PasswordField label="Choose a password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} maxLength={128} />
          <div className="mt-2 grid grid-cols-4 gap-1" aria-hidden="true">
            {[1, 2, 3, 4].map((n) => (
              <span key={n} className="h-1 overflow-hidden rounded-full bg-white/[0.08]">
                <motion.span className={cn("block h-full rounded-full", score >= 3 ? "bg-success" : score === 2 ? "bg-warning" : "bg-danger")} initial={false} animate={{ scaleX: score >= n ? 1 : 0 }} style={{ originX: 0 }} transition={spring.snappy} />
              </span>
            ))}
          </div>
          <ul className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-1 text-11">
            {hints.map((h) => (
              <li key={h.label} className={cn("flex items-center gap-1.5", h.ok ? "text-ink" : "text-ink-3")}>
                <Check className={cn("size-3", h.ok ? "text-success" : "opacity-40")} strokeWidth={3} />
                {h.label}
              </li>
            ))}
          </ul>
        </Rise>
        <Rise i={5} className="mt-4">
          <AgreeRow on={agree} onToggle={() => setAgree((v) => !v)}>
            I agree to the <DocLink slug="terms">Terms</DocLink> and have read the <DocLink slug="privacy">Privacy Policy</DocLink>.
          </AgreeRow>
        </Rise>
        <Problem text={problem} />
        <Rise i={6} className="mt-6 flex gap-2">
          <GlassButton variant="ghost" size="lg" onClick={onBack} leading={<ArrowLeft />}>
            Back
          </GlassButton>
          <GlassButton type="submit" variant="primary" size="lg" wide className="flex-1" loading={busy}>
            Create my account
          </GlassButton>
        </Rise>
      </form>
    </Step>
  );
}
