import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { supplierBalances } from "@/lib/purchases";
import { addPayment, deletePayment, deleteSupplier, saveSupplier } from "@/app/actions/purchases";
import { cn, datePresets, fmtDate, toDay, todayStr, vnd } from "@/lib/utils";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { MoneyInput } from "@/components/ui/money-input";
import { Table, Td, Th } from "@/components/ui/table";
import { ConfirmButton } from "@/components/confirm-button";
import { RangeFilter } from "@/components/range-filter";

type Entry = { key: string; date: Date; at: Date; label: React.ReactNode; plus: number; minus: number; payId?: string };
const bal = (n: number) => (n < 0 ? `Trả dư ${vnd(-n)}` : vnd(n));

export default async function SupplierDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tu?: string; den?: string; loi?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const month = datePresets()[2];
  const tu = sp.tu ?? month.tu;
  const den = sp.den ?? month.den;
  const s = await prisma.supplier.findUnique({ where: { id } });
  if (!s) notFound();
  const from = tu ? toDay(tu) : null;
  const to = den ? toDay(den) : null;
  const range = { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) };
  const [balance, purchases, payments, now] = await Promise.all([
    supplierBalances(from, to).then((l) => l.find((x) => x.id === id)!),
    prisma.purchase.findMany({ where: { supplierId: id, date: range }, include: { lines: { include: { ingredient: true } } } }),
    prisma.supplierPayment.findMany({ where: { supplierId: id, date: range } }),
    supplierBalances(null, null).then((l) => l.find((x) => x.id === id)!.closing),
  ]);

  const entries: Entry[] = [
    ...purchases.map((p) => ({
      key: p.id, date: p.date, at: p.createdAt, plus: p.total, minus: p.paidNow,
      label: <Link href={`/admin/nhap/${p.id}`} className="text-leaf-700 underline">Nhập: {p.lines.map((l) => l.ingredient.name).join(", ")}{p.paidNow ? " (có trả ngay)" : ""}</Link>,
    })),
    ...payments.map((p) => ({ key: p.id, date: p.date, at: p.createdAt, plus: 0, minus: p.amount, payId: p.id, label: <>Trả tiền{p.note ? `: ${p.note}` : ""}</> })),
  ].sort((a, b) => a.date.getTime() - b.date.getTime() || a.at.getTime() - b.at.getTime());
  let run = balance.opening;

  return (
    <div className="max-w-5xl space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <Link href="/admin/nha-cung-cap" className="text-sm text-slate-600">← Nhà cung cấp</Link>
        <h1 className="text-2xl font-bold">{s.name}</h1>
        {s.phone && <a href={`tel:${s.phone}`} className={buttonVariants({ variant: "outline", size: "sm" })}>Gọi {s.phone}</a>}
        <Link href={`/admin/nhap/moi?ncc=${s.id}`} className={buttonVariants({ size: "sm" })}>Nhập hàng của nhà này</Link>
      </div>
      {sp.loi && <p className="rounded bg-brand-50 p-2 text-sm text-brand-800">{sp.loi}</p>}

      <div className="grid gap-4 md:grid-cols-[1fr_320px]">
        <Card className="p-4">
          <div className="text-sm text-slate-600">Hiện đang nợ</div>
          <div className={cn("text-3xl font-bold", now > 0 ? "text-brand-700" : "text-leaf-700")}>{bal(now)}</div>
          {now < 0 && <p className="mt-1 text-sm text-slate-600">Bạn đã trả dư, lần nhập sau sẽ trừ vào số này.</p>}
        </Card>
        <Card className="p-4">
          <h2 className="mb-3 font-semibold">Ghi trả tiền</h2>
          <form key={now} action={addPayment} className="space-y-3">
            <input type="hidden" name="supplierId" value={s.id} />
            <div className="grid grid-cols-2 gap-2">
              <div><Label htmlFor="pdate">Ngày trả</Label><Input id="pdate" type="date" name="date" defaultValue={todayStr()} required /></div>
              <div><Label htmlFor="amount">Số tiền</Label><MoneyInput id="amount" name="amount" placeholder={now > 0 ? String(now) : ""} required /></div>
            </div>
            <Input name="note" placeholder="Ghi chú, ví dụ: chuyển khoản" aria-label="Ghi chú lần trả" />
            <Button className="w-full">Lưu lần trả</Button>
          </form>
        </Card>
      </div>

      <h2 className="pt-2 text-lg font-semibold">Sổ chi tiết</h2>
      <RangeFilter tu={tu} den={den} />
      <Table>
        <thead><tr><Th>Ngày</Th><Th>Nội dung</Th><Th className="text-right">Nhập</Th><Th className="text-right">Trả</Th><Th className="text-right">Còn nợ</Th><Th /></tr></thead>
        <tbody>
          <tr><Td colSpan={4} className="text-slate-600">Nợ đầu kỳ</Td><Td className="whitespace-nowrap text-right font-medium">{bal(balance.opening)}</Td><Td /></tr>
          {entries.map((e) => {
            run += e.plus - e.minus;
            return (
              <tr key={e.key}>
                <Td className="whitespace-nowrap">{fmtDate(e.date)}</Td>
                <Td>{e.label}</Td>
                <Td className="whitespace-nowrap text-right">{e.plus ? vnd(e.plus) : ""}</Td>
                <Td className="whitespace-nowrap text-right">{e.minus ? vnd(e.minus) : ""}</Td>
                <Td className="whitespace-nowrap text-right font-medium">{bal(run)}</Td>
                <Td className="w-14">
                  {e.payId && (
                    <form action={deletePayment}><input type="hidden" name="id" value={e.payId} /><ConfirmButton message="Xóa lần trả tiền này?" size="sm" variant="ghost" className="text-brand-600">Xóa</ConfirmButton></form>
                  )}
                </Td>
              </tr>
            );
          })}
          <tr className="font-semibold"><Td colSpan={2}>Cuối kỳ</Td><Td className="text-right">{vnd(balance.bought)}</Td><Td className="text-right">{vnd(balance.paid)}</Td><Td className={cn("whitespace-nowrap text-right", balance.closing > 0 ? "text-brand-700" : "text-leaf-700")}>{bal(balance.closing)}</Td><Td /></tr>
        </tbody>
      </Table>

      <Card className="p-4">
        <h2 className="mb-3 font-semibold">Thông tin nhà cung cấp</h2>
        <form action={saveSupplier} className="grid gap-3 sm:grid-cols-2">
          <input type="hidden" name="id" value={s.id} />
          <div><Label htmlFor="name">Tên</Label><Input id="name" name="name" defaultValue={s.name} required /></div>
          <div><Label htmlFor="phone">Điện thoại</Label><Input id="phone" name="phone" type="tel" defaultValue={s.phone ?? ""} /></div>
          <div><Label htmlFor="openingDebt">Nợ cũ trước khi dùng web</Label><MoneyInput id="openingDebt" name="openingDebt" defaultValue={s.openingDebt} /></div>
          <div><Label htmlFor="note">Ghi chú</Label><Input id="note" name="note" defaultValue={s.note ?? ""} /></div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked={s.active} className="accent-leaf-700" /> Đang lấy hàng</label>
          <div className="flex gap-2 sm:justify-end"><Button>Lưu thông tin</Button></div>
        </form>
        <form action={deleteSupplier} className="mt-3 border-t pt-3">
          <input type="hidden" name="id" value={s.id} />
          <ConfirmButton message="Xóa nhà cung cấp này?" variant="ghost" size="sm" className="text-brand-600">Xóa nhà cung cấp</ConfirmButton>
        </form>
      </Card>
    </div>
  );
}
