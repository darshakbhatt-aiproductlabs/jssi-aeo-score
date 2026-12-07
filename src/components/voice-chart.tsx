import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, XAxis, YAxis } from "recharts";

export function VoiceChart({ data }: { data: { engine: string; share: number }[] }) {
  const hi = data.reduce((best, row, i) => (row.share > data[best].share ? i : best), 0);
  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ left: 8, right: 16, top: 8, bottom: 0 }}>
          <CartesianGrid horizontal={false} stroke="#e1e5ea" />
          <XAxis type="number" domain={[0, 100]} tickFormatter={(v) => `${v}%`} stroke="#6b7785" fontSize={12} />
          <YAxis type="category" dataKey="engine" width={120} stroke="#6b7785" fontSize={12} />
          <Bar dataKey="share" barSize={16}>
            {data.map((row, i) => (
              <Cell key={row.engine} fill={i === hi ? "#629CCD" : "#162852"} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}