/**
 * Application mode. Inlined at build time (NEXT_PUBLIC_ prefix), so the demo
 * build dead-code-eliminates the local branch on the client and never calls
 * any server action that would touch SQLite.
 */
export type AppMode = "local" | "demo";

export const APP_MODE: AppMode = process.env.NEXT_PUBLIC_APP_MODE === "demo" ? "demo" : "local";
export const IS_DEMO = APP_MODE === "demo";
