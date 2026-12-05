import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { workerBalances } from "@/lib/workers";
import { saveWorker } from "@/app/actions/costs";
import { ACTIVE_STATUSES, addDays, datePresets, toDay, todayStr, vnd } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { MoneyInput } from "@/components/ui/money-input";
import { Table, Td, Th } from "@/components/ui/table";
import { ShiftForm } from "@/components/shift-form";

export default async function WorkersPage({ searchParams }: { searchParams: Promise<{ an?: string; loi?: string }> }) {
  const sp = await searchParams;
  const month = datePresets()[2];
  const [all, orders, shiftCount] = await Promise.all([
    workerBalances(toDay(month.tu), toDay(month.den)),
    prisma.order.findMany({ where: { status: { in: ACTIVE_STATUSES }, eventDate: { gte: toDay(addDays(todayStr(), -14)), lte: toDay(addDays(todayStr(), 14)) } }, orderBy: { eventDate: "asc" } }),
    prisma.workShift.count(),
  ]);
  const rows = all.filter((w) => w.active || w.owed !== 0 || sp.an);
  const owed = rows.reduce((s, w) => s + Math.max(0, w.owed), 0);

  return (
    <div className="max-w-5xl space-y-5">
      <h1 className="text-2xl font-bold">Nhân công</h1>
      {sp.loi && <p className="rounded bg-brand-50 p-2 text-sm text-brand-800">{sp.loi}</p>}
      <Card className="p-4">
        <h2 className="mb-3 font-semibold">Chấm công</h2>
        <ShiftForm workers={all.filter((w) => w.active)} orders={orders} resetKey={shiftCount} />
      </Card>

      <p className="text-sm">Đang nợ tiền công tổng <b className="text-brand-700">{vnd(owed)}</b>. Cột tháng này tính từ {month.tu.split("-").reverse().join("/")}.</p>
      <Table>
        <thead><tr><Th>Thợ</Th><Th>Điện thoại</Th><Th className="text-right">Công / buổi</Th><Th className="text-right">Buổi tháng này</Th><Th className="text-right">Tiền công tháng này</Th><Th className="text-right">Đang nợ</Th></tr></thead>
        <tbody>
          {rows.map((w) => (
            <tr key={w.id} className="hover:bg-leaf-50">
              <Td><Link href={`/admin/nhan-cong/${w.id}`} className="font-medium text-leaf-700 underline">{w.name}</Link>{!w.active && <span className="ml-2 text-xs text-slate-500">(nghỉ)</span>}</Td>
              <Td>{w.phone && <a href={`tel:${w.phone}`} className="hover:underline">{w.phone}</a>}</Td>
              <Td className="whitespace-nowrap text-right">{vnd(w.dailyRate)}</Td>
              <Td className="text-right">{w.periodShifts}</Td>
              <Td className="whitespace-nowrap text-right">{vnd(w.periodAmount)}</Td>
              <Td className={`whitespace-nowrap text-right ${w.owed > 0 ? "font-semibold text-brand-700" : "text-slate-500"}`}>{w.owed < 0 ? `Ứng trước ${vnd(-w.owed)}` : vnd(w.owed)}</Td>
            </tr>
          ))}
        </tbody>
      </Table>
      {all.length > rows.length && <Link href="?an=1" className="text-sm text-leaf-700 underline">Hiện cả thợ đã nghỉ</Link>}

      <Card className="p-4">
        <h2 className="mb-3 font-semibold">Thêm thợ</h2>
        <form action={saveWorker} className="grid gap-3 sm:grid-cols-2">
          <div><Label htmlFor="name">Tên</Label><Input id="name" name="name" required /></div>
          <div><Label htmlFor="phone">Điện thoại</Label><Input id="phone" name="phone" type="tel" /></div>
          <div><Label htmlFor="dailyRate">Tiền công một buổi</Label><MoneyInput id="dailyRate" name="dailyRate" required /></div>
          <div><Label htmlFor="openingDebt">Đang nợ từ trước</Label><MoneyInput id="openingDebt" name="openingDebt" placeholder="0" /></div>
          <div><Button>Thêm thợ</Button></div>
        </form>
      </Card>
    </div>
  );
}
