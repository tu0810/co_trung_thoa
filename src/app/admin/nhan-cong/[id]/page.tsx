import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { addWorkerPayment, deleteShift, deleteWorker, deleteWorkerPayment, saveWorker } from "@/app/actions/costs";
import { fmtDate, todayStr, vnd } from "@/lib/utils";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { MoneyInput } from "@/components/ui/money-input";
import { Table, Td, Th } from "@/components/ui/table";
import { ConfirmButton } from "@/components/confirm-button";

export default async function WorkerDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ loi?: string }> }) {
  const { id } = await params;
  const { loi } = await searchParams;
  const w = await prisma.worker.findUnique({ where: { id }, include: { shifts: { include: { order: true } }, payments: true } });
  if (!w) notFound();
  type E = { key: string; date: Date; at: Date; label: React.ReactNode; plus: number; minus: number; del: "shift" | "pay" };
  const entries: E[] = [
    ...w.shifts.map((s) => ({ key: s.id, date: s.date, at: s.createdAt, plus: s.amount, minus: 0, del: "shift" as const,
      label: s.order ? <Link href={`/admin/don/${s.order.id}`} className="text-leaf-700 underline">Công cỗ {s.order.customerName}</Link> : <>Công{s.note ? `: ${s.note}` : ""}</> })),
    ...w.payments.map((p) => ({ key: p.id, date: p.date, at: p.createdAt, plus: 0, minus: p.amount, del: "pay" as const, label: <>Trả công{p.note ? `: ${p.note}` : ""}</> })),
  ].sort((a, b) => a.date.getTime() - b.date.getTime() || a.at.getTime() - b.at.getTime());
  let run = w.openingDebt;
  const owed = w.openingDebt + w.shifts.reduce((s, x) => s + x.amount, 0) - w.payments.reduce((s, x) => s + x.amount, 0);

  return (
    <div className="max-w-5xl space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <Link href="/admin/nhan-cong" className="text-sm text-slate-600">← Nhân công</Link>
        <h1 className="text-2xl font-bold">{w.name}</h1>
        {w.phone && <a href={`tel:${w.phone}`} className={buttonVariants({ variant: "outline", size: "sm" })}>Gọi {w.phone}</a>}
      </div>
      {loi && <p className="rounded bg-brand-50 p-2 text-sm text-brand-800">{loi}</p>}
      <div className="grid gap-4 md:grid-cols-[1fr_320px]">
        <Card className="p-4">
          <div className="text-sm text-slate-600">Đang nợ tiền công</div>
          <div className={`text-3xl font-bold ${owed > 0 ? "text-brand-700" : "text-leaf-700"}`}>{owed < 0 ? `Ứng trước ${vnd(-owed)}` : vnd(owed)}</div>
          <div className="mt-1 text-sm text-slate-600">{w.shifts.length} buổi công · tiền công mặc định {vnd(w.dailyRate)}</div>
        </Card>
        <Card className="p-4">
          <h2 className="mb-3 font-semibold">Trả công / ứng tiền</h2>
          <form key={owed} action={addWorkerPayment} className="space-y-3">
            <input type="hidden" name="workerId" value={w.id} />
            <div className="grid grid-cols-2 gap-2">
              <div><Label htmlFor="pdate">Ngày</Label><Input id="pdate" type="date" name="date" defaultValue={todayStr()} /></div>
              <div><Label htmlFor="amount">Số tiền</Label><MoneyInput id="amount" name="amount" placeholder={owed > 0 ? String(owed) : ""} required /></div>
            </div>
            <Input name="note" placeholder="Ghi chú" aria-label="Ghi chú" />
            <Button className="w-full">Lưu</Button>
          </form>
        </Card>
      </div>

      <Table>
        <thead><tr><Th>Ngày</Th><Th>Nội dung</Th><Th className="text-right">Tiền công</Th><Th className="text-right">Đã trả</Th><Th className="text-right">Còn nợ</Th><Th /></tr></thead>
        <tbody>
          {w.openingDebt !== 0 && <tr><Td colSpan={4} className="text-slate-600">Nợ từ trước</Td><Td className="text-right">{vnd(w.openingDebt)}</Td><Td /></tr>}
          {entries.map((e) => {
            run += e.plus - e.minus;
            return (
              <tr key={e.key}>
                <Td className="whitespace-nowrap">{fmtDate(e.date)}</Td><Td>{e.label}</Td>
                <Td className="whitespace-nowrap text-right">{e.plus ? vnd(e.plus) : ""}</Td><Td className="whitespace-nowrap text-right">{e.minus ? vnd(e.minus) : ""}</Td>
                <Td className="whitespace-nowrap text-right font-medium">{vnd(run)}</Td>
                <Td className="w-14">
                  <form action={e.del === "shift" ? deleteShift : deleteWorkerPayment}><input type="hidden" name="id" value={e.key} /><ConfirmButton message="Xóa dòng này?" size="sm" variant="ghost" className="text-brand-600">Xóa</ConfirmButton></form>
                </Td>
              </tr>
            );
          })}
        </tbody>
      </Table>

      <Card className="p-4">
        <h2 className="mb-3 font-semibold">Thông tin thợ</h2>
        <form action={saveWorker} className="grid gap-3 sm:grid-cols-2">
          <input type="hidden" name="id" value={w.id} />
          <div><Label htmlFor="name">Tên</Label><Input id="name" name="name" defaultValue={w.name} required /></div>
          <div><Label htmlFor="phone">Điện thoại</Label><Input id="phone" name="phone" type="tel" defaultValue={w.phone ?? ""} /></div>
          <div><Label htmlFor="dailyRate">Tiền công một buổi</Label><MoneyInput id="dailyRate" name="dailyRate" defaultValue={w.dailyRate} /></div>
          <div><Label htmlFor="openingDebt">Nợ từ trước khi dùng web</Label><MoneyInput id="openingDebt" name="openingDebt" defaultValue={w.openingDebt} /></div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked={w.active} className="accent-leaf-700" /> Còn làm</label>
          <div className="sm:text-right"><Button>Lưu thông tin</Button></div>
        </form>
        <form action={deleteWorker} className="mt-3 border-t pt-3">
          <input type="hidden" name="id" value={w.id} />
          <ConfirmButton message="Xóa thợ này?" variant="ghost" size="sm" className="text-brand-600">Xóa thợ</ConfirmButton>
        </form>
      </Card>
    </div>
  );
}
