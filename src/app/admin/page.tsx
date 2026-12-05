import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { costCalculator } from "@/lib/cost";
import { ACTIVE_STATUSES, addDays, dayStr, fmtDate, toDay, todayStr, vnd } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Table, Td, Th } from "@/components/ui/table";
import { RevenueChart } from "@/components/revenue-chart";

type By = "ngay" | "tuan" | "thang";

function bucket(d: Date, by: By) {
  if (by === "thang") return dayStr(d).slice(0, 7);
  if (by === "tuan") {
    const monday = new Date(d.getTime() - ((d.getUTCDay() + 6) % 7) * 86400000);
    return dayStr(monday);
  }
  return dayStr(d);
}
const bucketLabel = (k: string, by: By) =>
  by === "thang" ? k.split("-").reverse().join("/") : (by === "tuan" ? "T. " : "") + k.slice(5).split("-").reverse().join("/");

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ tu?: string; den?: string; theo?: By }> }) {
  const sp = await searchParams;
  const tu = sp.tu || addDays(todayStr(), -90);
  const den = sp.den || addDays(todayStr(), 30);
  const by: By = sp.theo ?? "tuan";

  const orders = await prisma.order.findMany({
    where: { status: { in: ACTIVE_STATUSES }, eventDate: { gte: toDay(tu), lte: toDay(den) } },
    include: { dishes: true, expenses: true },
    orderBy: { eventDate: "asc" },
  });
  const calc = await costCalculator();

  const rows = new Map<string, { label: string; revenue: number; cost: number; other: number; profit: number }>();
  let revenue = 0, cost = 0, other = 0, debt = 0, mam = 0;
  for (const o of orders) {
    const r = o.pricePerMam * o.mamCount;
    // Đơn đã chốt dùng giá vốn cố định; chưa chốt thì ước tính theo giá mới nhất
    const c = o.lockedCost ?? Math.round(calc.perMam(o.dishes.map((d) => d.dishId)) * o.mamCount);
    const e = o.expenses.reduce((s, x) => s + x.amount, 0);
    revenue += r; cost += c; other += e; mam += o.mamCount;
    debt += Math.max(0, r - o.deposit - o.paid);
    const k = bucket(o.eventDate, by);
    const row = rows.get(k) ?? { label: bucketLabel(k, by), revenue: 0, cost: 0, other: 0, profit: 0 };
    row.revenue += r; row.cost += c; row.other += e; row.profit += r - c - e;
    rows.set(k, row);
  }
  const profit = revenue - cost - other;

  const upcoming = await prisma.order.findMany({
    where: { status: { in: ["BAO_GIA", "DA_COC"] }, eventDate: { gte: toDay(todayStr()) } },
    orderBy: { eventDate: "asc" },
    take: 8,
  });

  const tiles = [
    ["Doanh thu", revenue, "text-red-700"],
    ["Tiền hàng", cost, "text-amber-600"],
    ["Chi phí khác", other, "text-slate-600"],
    ["Lãi", profit, profit >= 0 ? "text-green-700" : "text-red-700"],
    ["Công nợ phải thu", debt, "text-purple-700"],
  ] as const;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Tổng quan</h1>
      <form className="flex flex-wrap items-end gap-3">
        <div><Label>Từ ngày</Label><Input type="date" name="tu" defaultValue={tu} /></div>
        <div><Label>Đến ngày</Label><Input type="date" name="den" defaultValue={den} /></div>
        <div>
          <Label>Gộp theo</Label>
          <Select name="theo" defaultValue={by}>
            <option value="ngay">Ngày</option>
            <option value="tuan">Tuần</option>
            <option value="thang">Tháng</option>
          </Select>
        </div>
        <Button>Xem</Button>
      </form>

      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {tiles.map(([label, v, color]) => (
          <Card key={label} className="p-4">
            <div className="text-sm text-slate-500">{label}</div>
            <div className={`text-xl font-bold ${color}`}>{vnd(v)}</div>
          </Card>
        ))}
      </div>
      <p className="text-sm text-slate-500">
        {orders.length} đơn (đã cọc + hoàn thành) · {mam} mâm · biên lãi {revenue ? Math.round((profit / revenue) * 100) : 0}%
      </p>

      <Card className="p-4"><RevenueChart data={[...rows.values()]} /></Card>

      <div>
        <h2 className="mb-2 text-lg font-semibold">Đơn sắp tới</h2>
        <Table>
          <thead><tr><Th>Ngày</Th><Th>Khách</Th><Th>Số mâm</Th><Th>Trạng thái</Th><Th></Th></tr></thead>
          <tbody>
            {upcoming.map((o) => (
              <tr key={o.id}>
                <Td>{fmtDate(o.eventDate)}</Td><Td>{o.customerName}</Td><Td>{o.mamCount}</Td>
                <Td>{o.status === "DA_COC" ? "Đã cọc" : "Báo giá"}</Td>
                <Td><Link href={`/admin/don/${o.id}`} className="text-red-700 underline">Chi tiết</Link></Td>
              </tr>
            ))}
          </tbody>
        </Table>
      </div>
    </div>
  );
}
