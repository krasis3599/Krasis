/**
 * Phone numbers as WhatsApp wants them: country code + number, digits only.
 * A bare 10-digit Indian mobile number gets +91.
 */
export function normalizePhone(input: string): string | null {
  const raw = input.trim();
  if (!/^[+0-9 ()-]{8,24}$/.test(raw)) return null;
  let d = raw.replace(/\D/g, "");
  if (raw.startsWith("00")) d = d.slice(2);
  else if (!raw.startsWith("+")) {
    if (d.length === 11 && d.startsWith("0")) d = d.slice(1);
    if (d.length === 10 && /^[6-9]/.test(d)) d = `91${d}`;
  }
  return /^[1-9][0-9]{7,14}$/.test(d) ? d : null;
}

const EMAIL = /^[^@\s<>"(),;:\\[\]]{1,64}@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,24}$/i;
export function normalizeEmail(input: string): string | null {
  const e = input.trim().toLowerCase();
  return e.length <= 254 && EMAIL.test(e) ? e : null;
}

/** "Meera Nair <meera@example.com>" → { name, email }. */
export function parseAddress(input: string): { name: string | null; email: string | null } {
  const m = /^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/.exec(input);
  if (m) return { name: m[1]!.trim() || null, email: normalizeEmail(m[2]!) };
  return { name: null, email: normalizeEmail(input) };
}

/** Strip anything that could break out of a header or display name. */
export function safeLine(s: string, max: number): string {
  return s.replace(/[\r\n\t\0]+/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
}
