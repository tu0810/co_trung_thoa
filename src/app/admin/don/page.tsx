import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { STATUS, debtOf, fmtDate, toDay, vnd } from "@/lib/utils";
import { Input, Label, Select } from "@/components/ui/input";
import { Button, buttonVariants } from "@/components/ui/button";
import { Table, Td, Th } from "@/components/ui/table";
import { StatusBadge } from "@/components/status-badge";
import { GetForm } from "@/components/get-form";

export default async function OrdersPage({ searchParams }: { searchParams: Promise<{ tt?: string; tu?: string; den?: string; q?: string; no?: string }> }) {
  const { tt = "", tu = "", den = "", q = "", no = "" } = await searchParams;
  const orders = await prisma.order.findMany({
    where: {
      ...(tt ? { status: tt } : {}),
      eventDate: { ...(tu ? { gte: toDay(tu) } : {}), ...(den ? { lte: toDay(den) } : {}) },
      ...(q ? { OR: [{ customerName: { contains: q } }, { phone: { contains: q } }] } : {}),
    },
    orderBy: { eventDate: "desc" },
  });
  const rows = orders
    .map((o) => ({ ...o, total: o.pricePerMam * o.mamCount, debt: debtOf(o) }))
    .filter((o) => !no || o.debt > 0);
  const sumDebt = rows.reduce((s, o) => s + Math.max(0, o.debt), 0);
  const live = rows.filter((o) => o.status !== "HUY");
  const sumTotal = live.reduce((s, o) => s + o.total, 0);
  const sumMam = live.reduce((s, o) => s + o.mamCount, 0);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Đơn hàng</h1>
        <Link href="/admin/don/moi" className={buttonVariants()}>Tạo đơn</Link>
      </div>
      <GetForm className="flex flex-wrap items-end gap-2">
        <div><Label>Tìm</Label><Input name="q" defaultValue={q} placeholder="Tên / SĐT" /></div>
        <div>
          <Label>Trạng thái</Label>
          <Select name="tt" defaultValue={tt}>
            <option value="">Tất cả</option>
            {Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </Select>
        </div>
        <div><Label>Từ ngày</Label><Input type="date" name="tu" defaultValue={tu} /></div>
        <div><Label>Đến ngày</Label><Input type="date" name="den" defaultValue={den} /></div>
        <label className="flex h-9 items-center gap-1 text-sm"><input type="checkbox" name="no" value="1" defaultChecked={!!no} /> Chỉ đơn còn nợ</label>
        <Button>Lọc</Button>
        <a href={`/admin/bao-cao/xuat?loai=don&tu=${tu}&den=${den}`} className={buttonVariants({ variant: "outline" })}>Xuất Excel</a>
      </GetForm>
      <p className="text-sm text-slate-600">{rows.length} đơn · {sumMam} mâm · tổng tiền (không tính đơn hủy) <b>{vnd(sumTotal)}</b> · tổng công nợ: <b className="text-brand-700">{vnd(sumDebt)}</b></p>
      <ul className="space-y-3 md:hidden">
        {rows.map((o) => (
          <li key={o.id} className="rounded-xl border p-4">
            <Link href={`/admin/don/${o.id}`} className="block">
              <span className="flex items-start justify-between gap-2"><b>{o.customerName}</b><StatusBadge s={o.status} /></span>
              <span className="mt-1 block text-sm text-slate-600">{fmtDate(o.eventDate)}, {o.mamCount} mâm, {o.location}</span>
              <span className="mt-2 flex justify-between text-sm"><span>{vnd(o.total)}</span>{o.debt > 0 && <span className="font-semibold text-brand-700">Còn nợ {vnd(o.debt)}</span>}</span>
            </Link>
            <a href={`tel:${o.phone}`} className={buttonVariants({ variant: "outline", className: "mt-3 h-11 w-full" })}>Gọi {o.phone}</a>
          </li>
        ))}
      </ul>
      <div className="hidden md:block"><Table>
        <thead>
          <tr><Th>Ngày tổ chức</Th><Th>Khách</Th><Th>SĐT</Th><Th>Địa điểm</Th><Th className="text-right">Số mâm</Th><Th className="text-right">Tổng tiền</Th><Th className="text-right">Đã thu</Th><Th className="text-right">Còn nợ</Th><Th>Trạng thái</Th></tr>
        </thead>
        <tbody>
          {rows.map((o) => (
            <tr key={o.id} className="hover:bg-amber-50/50">
              <Td><Link href={`/admin/don/${o.id}`} className="font-medium text-brand-700 underline">{fmtDate(o.eventDate)}</Link></Td>
              <Td className="whitespace-nowrap">{o.customerName}</Td>
              <Td><a href={`tel:${o.phone}`} className="hover:underline">{o.phone}</a></Td>
              <Td>{o.location}</Td>
              <Td className="text-right">{o.mamCount}</Td>
              <Td className="whitespace-nowrap text-right">{vnd(o.total)}</Td>
              <Td className="whitespace-nowrap text-right">{vnd(o.deposit + o.paid)}</Td>
              <Td className={`whitespace-nowrap text-right ${o.debt > 0 ? "font-medium text-brand-700" : "text-slate-400"}`}>{vnd(o.debt)}</Td>
              <Td><StatusBadge s={o.status} /></Td>
            </tr>
          ))}
        </tbody>
      </Table></div>
    </div>
  );
}
