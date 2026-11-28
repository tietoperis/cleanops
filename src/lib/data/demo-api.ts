/**
 * Demo-mode API: the shared business logic running in the browser on top of
 * the in-memory repository. No server, no database. The store lives in module
 * memory, so a page reload always starts again from the seed data.
 */
import { buildSeedData } from "@/data/seed";
import { helsinkiToday } from "@/domain/dates";
import { createCleanOpsService } from "@/domain/service";
import { MemoryRepository } from "./memory-repository";

function create() {
  const seed = () => buildSeedData(helsinkiToday());
  const repo = new MemoryRepository(seed());
  return {
    api: createCleanOpsService(repo),
    subscribe: repo.subscribe,
    current: repo.current,
    reset: () => repo.reset(seed()),
  };
}

let instance: ReturnType<typeof create> | null = null;

/** Client-only singleton (never call during server rendering). */
export function getDemo() {
  if (typeof window === "undefined") throw new Error("Demo store is browser-only");
  instance ??= create();
  return instance;
}
