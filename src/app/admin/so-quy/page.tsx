import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { MONEY_STATUSES } from "@/lib/finance";
import { PAY_KIND, PAY_METHOD, cn, datePresets, fmtDate, toDay, todayStr, vnd } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Table, Td, Th } from "@/components/ui/table";
import { RangeFilter } from "@/components/range-filter";

type Row = { date: Date; group: string; text: string; amount: number; link?: string };

/**
 * Sổ quỹ: tiền thực vào / ra trong khoảng ngày (khác báo cáo lãi lỗ tính theo ngày cỗ).
 * Thu: tiền khách trả (hoàn trả ghi âm). Chi: trả ngay khi nhập hàng, trả nợ nhà cung cấp,
 * trả công thợ, chi phí chung, chi phí phát sinh trong đơn (tính vào ngày cỗ, chỉ cỗ đã diễn ra).
 */
export default async function CashBookPage({ searchParams }: { searchParams: Promise<{ tu?: string; den?: string }> }) {
  const sp = await searchParams;
  const month = datePresets()[2];
  const tu = sp.tu ?? month.tu;
  const den = sp.den ?? month.den;
  const date = { ...(tu ? { gte: toDay(tu) } : {}), ...(den ? { lte: toDay(den) } : {}) };

  const [pays, purchases, supPays, workerPays, expenses, orderExps] = await Promise.all([
    prisma.customerPayment.findMany({ where: { date }, include: { order: true } }),
    prisma.purchase.findMany({ where: { date, paidNow: { gt: 0 } }, include: { supplier: true } }),
    prisma.supplierPayment.findMany({ where: { date }, include: { supplier: true } }),
    prisma.workerPayment.findMany({ where: { date }, include: { worker: true } }),
    prisma.expense.findMany({ where: { date } }),
    prisma.orderExpense.findMany({ where: { order: { eventDate: { ...date, lte: date.lte && date.lte < toDay(todayStr()) ? date.lte : toDay(todayStr()) }, status: { in: MONEY_STATUSES } } }, include: { order: true } }),
  ]);

  const ins: Row[] = pays.map((p) => ({
    date: p.date, group: `Khách trả (${PAY_METHOD[p.method] ?? p.method})`,
    text: `${PAY_KIND[p.kind]}: ${p.order.customerName}${p.note ? `, ${p.note}` : ""}`,
    amount: p.kind === "HOAN" ? -p.amount : p.amount, link: `/admin/don/${p.orderId}`,
  }));
  const outs: Row[] = [
    ...purchases.map((p) => ({ date: p.date, group: "Trả ngay khi nhập hàng", text: p.supplier?.name ?? "Mua lẻ", amount: p.paidNow, link: `/admin/nhap/${p.id}` })),
    ...supPays.map((p) => ({ date: p.date, group: "Trả nợ nhà cung cấp", text: p.supplier.name + (p.note ? `, ${p.note}` : ""), amount: p.amount, link: `/admin/nha-cung-cap/${p.supplierId}` })),
    ...workerPays.map((p) => ({ date: p.date, group: "Trả công thợ", text: p.worker.name + (p.note ? `, ${p.note}` : ""), amount: p.amount, link: `/admin/nhan-cong/${p.workerId}` })),
    ...expenses.map((e) => ({ date: e.date, group: "Chi phí chung", text: e.category + (e.note ? `, ${e.note}` : ""), amount: e.amount, link: "/admin/chi-phi" })),
    ...orderExps.map((e) => ({ date: e.order.eventDate, group: "Chi phí trong đơn", text: `${e.name}: ${e.order.customerName}`, amount: e.amount, link: `/admin/don/${e.orderId}` })),
  ];
  const sum = (l: Row[]) => l.reduce((s, r) => s + r.amount, 0);
  const groups = (l: Row[]) => {
    const m = new Map<string, number>();
    for (const r of l) m.set(r.group, (m.get(r.group) ?? 0) + r.amount);
    return [...m].sort((a, b) => b[1] - a[1]);
  };
  const totalIn = sum(ins), totalOut = sum(outs), net = totalIn - totalOut;
  const all = [...ins.map((r) => ({ ...r, in: true })), ...outs.map((r) => ({ ...r, in: false }))]
    .sort((a, b) => b.date.getTime() - a.date.getTime() || Number(b.in) - Number(a.in));

  return (
    <div className="max-w-5xl space-y-5">
      <h1 className="text-2xl font-bold">Sổ quỹ (thu chi)</h1>
      <p className="text-sm text-slate-600">Tiền thực vào và ra theo ngày thu, ngày trả. Khác với lãi lỗ ở Báo cáo (tính theo ngày cỗ, gồm cả tiền còn nợ).</p>
      <RangeFilter tu={tu} den={den} />

      <div className="grid gap-3 sm:grid-cols-3">
        {([["Tổng thu", totalIn, "text-green-700"], ["Tổng chi", totalOut, "text-brand-700"], ["Chênh lệch", net, net >= 0 ? "text-green-700" : "text-brand-700"]] as const).map(([l, v, c]) => (
          <Card key={l} className="p-4"><div className="text-sm text-slate-500">{l}</div><div className={`text-xl font-bold ${c}`}>{vnd(v)}</div></Card>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {([["Thu", ins], ["Chi", outs]] as const).map(([title, l]) => (
          <Card key={title} className="p-4">
            <h2 className="mb-2 font-semibold">{title} theo nhóm</h2>
            {l.length === 0 ? <p className="text-sm text-slate-600">Không có.</p> : (
              <ul className="divide-y text-sm">{groups(l).map(([g, v]) => <li key={g} className="flex justify-between py-2"><span>{g}</span><b>{vnd(v)}</b></li>)}</ul>
            )}
          </Card>
        ))}
      </div>

      {all.length > 0 && (
        <Table>
          <thead><tr><Th>Ngày</Th><Th>Nhóm</Th><Th>Nội dung</Th><Th className="text-right">Thu</Th><Th className="text-right">Chi</Th></tr></thead>
          <tbody>
            {all.map((r, i) => (
              <tr key={i}>
                <Td className="whitespace-nowrap">{fmtDate(r.date)}</Td>
                <Td className="whitespace-nowrap text-slate-600">{r.group}</Td>
                <Td>{r.link ? <Link href={r.link} className="hover:underline">{r.text}</Link> : r.text}</Td>
                <Td className={cn("whitespace-nowrap text-right", r.in && "font-medium text-green-700")}>{r.in ? vnd(r.amount) : ""}</Td>
                <Td className={cn("whitespace-nowrap text-right", !r.in && "font-medium text-brand-700")}>{r.in ? "" : vnd(r.amount)}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </div>
  );
}
