"use client";
import { Bar, CartesianGrid, Legend, Line, ComposedChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

type Row = { label: string; revenue: number; cost: number; other: number; profit: number };
const short = (n: number) => (Math.abs(n) >= 1e6 ? (n / 1e6).toFixed(1) + "tr" : Math.round(n / 1000) + "k");
const full = (n: number) => new Intl.NumberFormat("vi-VN").format(Math.round(n)) + " đ";

export function RevenueChart({ data }: { data: Row[] }) {
  return (
    <ResponsiveContainer width="100%" height={340}>
      <ComposedChart data={data} margin={{ left: 8, right: 8 }}>
        <CartesianGrid strokeDasharray="3 3" vertical={false} />
        <XAxis dataKey="label" fontSize={12} />
        <YAxis tickFormatter={short} fontSize={12} width={56} />
        <Tooltip formatter={(v) => full(Number(v))} />
        <Legend />
        <Bar dataKey="revenue" name="Doanh thu" fill="#b91c1c" radius={[4, 4, 0, 0]} />
        <Bar dataKey="cost" name="Tiền hàng" fill="#f59e0b" radius={[4, 4, 0, 0]} />
        <Bar dataKey="other" name="Chi phí khác" fill="#94a3b8" radius={[4, 4, 0, 0]} />
        <Line dataKey="profit" name="Lãi" stroke="#15803d" strokeWidth={2} dot />
      </ComposedChart>
    </ResponsiveContainer>
  );
}
