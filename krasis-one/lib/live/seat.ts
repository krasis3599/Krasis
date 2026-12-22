"use client";

import { createContext, useContext } from "react";
import { atLeast, levelFor, type Access, type Area, type Feature, type Level } from "@/lib/plans";
import type { Seat } from "./account";

/** What the signed-in person may open and change. Mirrors the server, which has the final say. */
export type Perms = {
  role: "owner" | "staff";
  features: readonly string[];
  has: (f: Feature) => boolean;
  level: (a: Area) => Level;
  can: (a: Area, need?: Level) => boolean;
  owner: boolean;
  seat: Seat;
};

export function makePerms(seat: Seat, features: readonly string[]): Perms {
  const role = seat.role ?? "staff";
  const level = (a: Area) => levelFor(role, (seat.access ?? {}) as Access, features, a);
  return {
    role,
    features,
    has: (f) => features.includes(f),
    level,
    can: (a, need = "view") => atLeast(level(a), need),
    owner: role === "owner",
    seat,
  };
}

const everything: Perms = makePerms({ role: "owner", access: {}, session: null, deviceLimit: null }, ["email", "whatsapp", "automations", "mailboxes", "team", "earnings"]);
export const PermsContext = createContext<Perms>(everything);
export const usePerms = () => useContext(PermsContext);
