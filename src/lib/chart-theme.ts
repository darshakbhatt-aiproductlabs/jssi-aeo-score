import type { ThemeMode } from "@/lib/store";

export function chartPalette(theme: ThemeMode) {
  const dark = theme === "dark";
  return {
    grid: dark ? "#1e2d4a" : "#e2e8f0",
    axis: dark ? "#94a3b8" : "#64748b",
    tipBg: dark ? "#111b30" : "#ffffff",
    tipBorder: dark ? "#1e2d4a" : "#e2e8f0",
    tipText: dark ? "#e2e8f0" : "#0f172a",
    cursor: dark ? "#1a2742" : "#f1f5f9",
    navy: dark ? "#93c5fd" : "#162852",
    blue: dark ? "#38bdf8" : "#4e84b5",
    green: dark ? "#34d399" : "#2e7d5b",
  };
}
