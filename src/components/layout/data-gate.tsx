"use client";
import { Loader2 } from "lucide-react";
import { useDataContext } from "@/lib/data/data-provider";

/** Renders children only once the snapshot has loaded. */
export function DataGate({ children }: { children: React.ReactNode }) {
  const ctx = useDataContext();
  if (!ctx?.snapshot) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center gap-2 text-muted-foreground">
        <Loader2 className="size-5 animate-spin" />
        <span>Ladataan tietoja…</span>
      </div>
    );
  }
  return <>{children}</>;
}
