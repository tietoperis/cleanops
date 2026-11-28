"use client";
/**
 * Client-side data context shared by every page.
 *
 * - local mode → API calls are server actions (Prisma + SQLite on the server)
 * - demo mode  → API calls run the same service in the browser against an
 *                in-memory repository seeded with mock data
 *
 * Pages read a full Snapshot and derive all figures with the shared pure
 * domain functions, so statistics always reflect the current data.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import type { CleanOpsApi } from "@/domain/service";
import type { OpResult, Snapshot } from "@/domain/types";
import { IS_DEMO } from "@/lib/mode";
import * as serverActions from "@/server/actions";
import { getDemo } from "./demo-api";

interface DataContextValue {
  snapshot: Snapshot | null;
  api: CleanOpsApi;
  isDemo: boolean;
  refresh: () => Promise<void>;
  /** Run a mutation, show success/error/warning toasts and refresh data. */
  run: <T>(op: () => Promise<OpResult<T>>, successMessage?: string) => Promise<OpResult<T>>;
  resetDemo: () => void;
}

const DataContext = createContext<DataContextValue | null>(null);

const localApi = serverActions as unknown as CleanOpsApi;

const noopSubscribe = () => () => {};

export function DataProvider({ children }: { children: React.ReactNode }) {
  // Demo: in-memory store, subscribed synchronously; null during SSR so the
  // seed is always generated in the browser with the viewer's current date.
  const demoSnapshot = useSyncExternalStore(
    IS_DEMO ? (cb) => getDemo().subscribe(cb) : noopSubscribe,
    () => (IS_DEMO ? getDemo().current() : null),
    () => null,
  );
  const [localSnapshot, setLocalSnapshot] = useState<Snapshot | null>(null);
  const isClient = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
  const api: CleanOpsApi | null = IS_DEMO ? (isClient ? getDemo().api : null) : localApi;
  const snapshot = IS_DEMO ? demoSnapshot : localSnapshot;

  const refresh = useCallback(async () => {
    if (IS_DEMO) return;
    try {
      setLocalSnapshot(await localApi.getSnapshot());
    } catch (err) {
      console.error(err);
      toast.error("Tietojen lataus epäonnistui. Onko tietokanta alustettu (npm run setup)?");
    }
  }, []);

  useEffect(() => {
    if (IS_DEMO) return;
    let cancelled = false;
    localApi
      .getSnapshot()
      .then((s) => !cancelled && setLocalSnapshot(s))
      .catch((err) => {
        console.error(err);
        toast.error("Tietojen lataus epäonnistui. Onko tietokanta alustettu (npm run setup)?");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const run = useCallback(
    async <T,>(op: () => Promise<OpResult<T>>, successMessage?: string): Promise<OpResult<T>> => {
      let result: OpResult<T>;
      try {
        result = await op();
      } catch (err) {
        console.error(err);
        result = { ok: false, error: "Toiminto epäonnistui. Yritä uudelleen." };
      }
      if (result.ok) {
        if (successMessage) toast.success(successMessage);
        for (const w of result.warnings ?? []) toast.warning(w, { duration: 10_000 });
      } else {
        toast.error(result.error);
      }
      // Always refresh: even a failed op may mean our view was stale.
      if (!IS_DEMO) await refresh();
      return result;
    },
    [refresh],
  );

  const resetDemo = useCallback(() => {
    if (IS_DEMO) getDemo().reset();
    toast.success("Demo palautettu alkutilaan.");
  }, []);

  const value = useMemo<DataContextValue | null>(
    () => (api ? { snapshot, api, isDemo: IS_DEMO, refresh, run, resetDemo } : null),
    [api, snapshot, refresh, run, resetDemo],
  );

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

/** Access the data layer. Returns null until the adapter is ready. */
export function useDataContext() {
  return useContext(DataContext);
}

/** For components rendered inside <DataGate>: snapshot is guaranteed. */
export function useData() {
  const ctx = useContext(DataContext);
  if (!ctx || !ctx.snapshot) throw new Error("useData() must be used inside <DataGate>");
  return { ...ctx, snapshot: ctx.snapshot };
}
