/**
 * Switches for parts of the product that are parked for now. Flip one back to true to
 * bring the whole feature back (nav, screen, chat intents and AI tool).
 */
export const features = {
  /** Paid ads (Instagram/Facebook): screen, approvals, chat intent and the draft_ad tool. */
  ads: false,
  /**
   * Live AI (Claude / Gemini through the backend or an owner's key). Off: the assistant is a
   * menu of questions (`lib/agent-sim/questions.ts`) answered from the app's data by the
   * built-in brain — no typing, no keys, no running cost.
   */
  liveAI: false,
} as const;
