import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { ACTIVE_STATUSES, debtOf, fmtDate, vnd } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Table, Td, Th } from "@/components/ui/table";
import { GetForm } from "@/components/get-form";

/** Khách hàng: gộp các đơn theo số điện thoại để biết khách quen, tổng đã đặt và còn nợ */
export default async function CustomersPage({ searchParams }: { searchParams: Promise<{ q?: string; no?: string }> }) {
  const { q = "", no = "" } = await searchParams;
  const orders = await prisma.order.findMany({
    where: q ? { OR: [{ customerName: { contains: q } }, { phone: { contains: q } }] } : {},
    orderBy: { eventDate: "desc" },
  });
  const map = new Map<string, { name: string; phone: string; orders: number; cancelled: number; mam: number; total: number; received: number; debt: number; last: Date }>();
  for (const o of orders) {
    const key = o.phone.replace(/\D/g, "").replace(/^84(?=\d{9}$)/, "0");
    // Đơn mới nhất đứng trước nên tên khách lấy theo lần đặt gần nhất
    const c = map.get(key) ?? { name: o.customerName, phone: o.phone, orders: 0, cancelled: 0, mam: 0, total: 0, received: 0, debt: 0, last: o.eventDate };
    if (ACTIVE_STATUSES.includes(o.status)) { c.orders++; c.mam += o.mamCount; c.total += o.pricePerMam * o.mamCount; }
    if (o.status === "HUY") c.cancelled++;
    c.received += o.deposit + o.paid;
    c.debt += debtOf(o);
    map.set(key, c);
  }
  const rows = [...map.values()].filter((c) => !no || c.debt > 0).sort((a, b) => b.debt - a.debt || b.total - a.total);
  const sum = (k: "total" | "received" | "debt") => rows.reduce((s, c) => s + c[k], 0);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Khách hàng</h1>
      <GetForm className="flex flex-wrap items-center gap-2">
        <Input name="q" defaultValue={q} placeholder="Tên / SĐT" className="max-w-xs" />
        <label className="flex h-9 items-center gap-1 text-sm"><input type="checkbox" name="no" value="1" defaultChecked={!!no} /> Chỉ khách còn nợ</label>
        <Button>Tìm</Button>
      </GetForm>
      <p className="text-sm text-slate-600">
        {rows.length} khách · đã đặt (đã cọc + hoàn thành) <b>{vnd(sum("total"))}</b> · đã thu <b>{vnd(sum("received"))}</b> · còn nợ <b className="text-brand-700">{vnd(sum("debt"))}</b>
      </p>
      <Table>
        <thead>
          <tr><Th>Khách</Th><Th>SĐT</Th><Th className="text-right">Số cỗ</Th><Th className="text-right">Số mâm</Th><Th className="text-right">Tổng đã đặt</Th><Th className="text-right">Đã thu</Th><Th className="text-right">Còn nợ</Th><Th>Cỗ gần nhất</Th></tr>
        </thead>
        <tbody>
          {rows.map((c) => (
            <tr key={c.phone} className="hover:bg-amber-50/50">
              <Td><Link href={`/admin/don?q=${encodeURIComponent(c.phone)}`} className="font-medium text-brand-700 underline">{c.name}</Link>{c.orders > 1 && <span className="ml-2 rounded-full bg-leaf-100 px-2 text-xs text-leaf-700">Khách quen</span>}</Td>
              <Td><a href={`tel:${c.phone}`} className="hover:underline">{c.phone}</a></Td>
              <Td className="text-right">{c.orders}{c.cancelled > 0 && <span className="text-xs text-slate-500"> (+{c.cancelled} hủy)</span>}</Td>
              <Td className="text-right">{c.mam}</Td>
              <Td className="whitespace-nowrap text-right">{vnd(c.total)}</Td>
              <Td className="whitespace-nowrap text-right">{vnd(c.received)}</Td>
              <Td className={`whitespace-nowrap text-right ${c.debt > 0 ? "font-semibold text-brand-700" : "text-slate-400"}`}>{vnd(c.debt)}</Td>
              <Td className="whitespace-nowrap">{fmtDate(c.last)}</Td>
            </tr>
          ))}
        </tbody>
      </Table>
    </div>
  );
}
