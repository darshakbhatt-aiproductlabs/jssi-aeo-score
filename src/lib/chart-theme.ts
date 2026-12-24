import type { ThemeMode } from "@/lib/store";

export function chartPalette(theme: ThemeMode) {
  const dark = theme === "dark";
  return {
    grid: dark ? "#1e2d4a" : "#e2e8f0",
    axis: dark ? "#94a3b8" : "#64748b",
    tipBg: dark ? "rgba(15, 23, 42, 0.78)" : "rgba(255, 255, 255, 0.78)",
    tipBorder: dark ? "rgba(255,255,255,0.14)" : "rgba(255,255,255,0.72)",
    tipText: dark ? "#e2e8f0" : "#0f172a",
    cursor: dark ? "#1a2742" : "#f1f5f9",
    navy: dark ? "#93c5fd" : "#162852",
    blue: dark ? "#38bdf8" : "#4e84b5",
    green: dark ? "#34d399" : "#2e7d5b",
  };
}

export function chartTip(theme: ThemeMode) {
  const ink = chartPalette(theme);
  return {
    background: ink.tipBg,
    border: `1px solid ${ink.tipBorder}`,
    color: ink.tipText,
    borderRadius: 12,
    backdropFilter: "blur(12px)",
    WebkitBackdropFilter: "blur(12px)",
    boxShadow: "inset 0 1px 0 rgba(255,255,255,0.35)",
  } as const;
}
