"use client";
import { useSyncExternalStore } from "react";
import { helsinkiToday } from "@/domain/dates";

const subscribe = (cb: () => void) => {
  const t = setInterval(cb, 60_000);
  return () => clearInterval(t);
};

/** Today's date in Helsinki; null during server prerender. */
export function useToday(): string | null {
  return useSyncExternalStore(subscribe, helsinkiToday, () => null);
}
