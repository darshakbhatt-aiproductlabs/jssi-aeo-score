import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { chartPalette } from "@/lib/chart-theme";
import { useApp } from "@/lib/store";

export function VoiceChart({ data }: { data: { engine: string; share: number }[] }) {
  const theme = useApp((s) => s.theme);
  const ink = chartPalette(theme);
  const hi = data.reduce((best, row, i) => (row.share > data[best].share ? i : best), 0);
  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ left: 8, right: 16, top: 8, bottom: 0 }}>
          <CartesianGrid horizontal={false} stroke={ink.grid} />
          <XAxis type="number" domain={[0, 100]} tickFormatter={(v) => `${v}%`} stroke={ink.axis} fontSize={12} />
          <YAxis type="category" dataKey="engine" width={120} stroke={ink.axis} fontSize={12} />
          <Tooltip cursor={{ fill: ink.cursor }} contentStyle={{ background: ink.tipBg, border: `1px solid ${ink.tipBorder}`, color: ink.tipText, borderRadius: 8 }} />
          <Bar dataKey="share" barSize={16} radius={[0, 6, 6, 0]}>
            {data.map((row, i) => (
              <Cell key={row.engine} fill={i === hi ? ink.blue : ink.navy} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
