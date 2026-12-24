import { Bar, BarChart, CartesianGrid, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { chartPalette, chartTip } from "@/lib/chart-theme";
import { useApp } from "@/lib/store";

export function VoiceChart({ data }: { data: { engine: string; share: number }[] }) {
  const theme = useApp((s) => s.theme);
  const ink = chartPalette(theme);
  const rows = data.map((row) => ({ ...row, share: Math.max(0, Math.min(100, Math.round(row.share))) }));
  const hi = rows.reduce((best, row, i) => (row.share > rows[best].share ? i : best), 0);
  return (
    <div className="h-72 w-full min-w-0">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} layout="vertical" margin={{ left: 8, right: 36, top: 8, bottom: 4 }} barCategoryGap="28%">
          <CartesianGrid horizontal={false} stroke={ink.grid} />
          <XAxis type="number" domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} allowDataOverflow tickFormatter={(value) => `${value}%`} stroke={ink.axis} fontSize={12} />
          <YAxis type="category" dataKey="engine" width={108} stroke={ink.axis} fontSize={12} />
          <Tooltip cursor={{ fill: ink.cursor }} contentStyle={chartTip(theme)} formatter={(value) => [`${value}%`, "Share of voice"]} />
          <Bar dataKey="share" radius={[0, 8, 8, 0]} background={{ fill: theme === "dark" ? "rgba(255,255,255,0.06)" : "rgba(15,23,42,0.06)" }} minPointSize={4}>
            {rows.map((row, i) => (
              <Cell key={row.engine} fill={i === hi ? ink.blue : ink.navy} />
            ))}
            <LabelList dataKey="share" position="right" formatter={(value: number) => `${value}%`} fill={ink.axis} fontSize={11} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}