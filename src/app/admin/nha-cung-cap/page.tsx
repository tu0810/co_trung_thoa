import Link from "next/link";
import { supplierBalances } from "@/lib/purchases";
import { saveSupplier } from "@/app/actions/purchases";
import { addDays, cn, datePresets, fmtDate, toDay, vnd } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { MoneyInput } from "@/components/ui/money-input";
import { Table, Td, Th } from "@/components/ui/table";
import { RangeFilter } from "@/components/range-filter";

const debtCls = (n: number) => cn("whitespace-nowrap text-right", n > 0 ? "font-semibold text-brand-700" : n < 0 ? "text-leaf-700" : "text-slate-400");
/** Số âm = mình trả dư, nhà cung cấp đang giữ tiền trước */
const debtText = (n: number) => (n < 0 ? `Trả dư ${vnd(-n)}` : vnd(n));

export default async function SuppliersPage({ searchParams }: { searchParams: Promise<{ tu?: string; den?: string; an?: string; loi?: string }> }) {
  const sp = await searchParams;
  const month = datePresets()[2];
  const tu = sp.tu ?? month.tu;
  const den = sp.den ?? month.den;
  const all = await supplierBalances(tu ? toDay(tu) : null, den ? toDay(den) : null);
  // Nhà ngừng lấy hàng mà hết nợ thì ẩn cho gọn
  const rows = all.filter((s) => s.active || s.closing !== 0 || sp.an);
  const sum = rows.reduce((t, s) => ({ opening: t.opening + s.opening, bought: t.bought + s.bought, paid: t.paid + s.paid, closing: t.closing + s.closing }), { opening: 0, bought: 0, paid: 0, closing: 0 });
  const owe = rows.reduce((t, s) => t + Math.max(0, s.closing), 0);
  const over = rows.reduce((t, s) => t + Math.max(0, -s.closing), 0);
  const period = tu || den ? `${tu ? fmtDate(toDay(tu)) : "đầu"} – ${den ? fmtDate(toDay(den)) : "nay"}` : "toàn bộ";
  const link = (id: string) => `/admin/nha-cung-cap/${id}?${new URLSearchParams({ tu, den })}`;

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">Nhà cung cấp và công nợ</h1>
      <RangeFilter tu={tu} den={den} />
      <p className="text-sm text-slate-600">
        Kỳ {period}. Nợ đầu kỳ tính đến hết ngày {tu ? fmtDate(toDay(addDays(tu, -1))) : "trước khi dùng web"}. Cuối kỳ còn nợ <b className="text-brand-700">{vnd(owe)}</b>{over > 0 && <> và đang trả dư <b className="text-leaf-700">{vnd(over)}</b></>}.
      </p>
      {sp.loi && <p className="rounded bg-brand-50 p-2 text-sm text-brand-800">{sp.loi}</p>}

      <ul className="space-y-3 md:hidden">
        {rows.map((s) => (
          <li key={s.id}>
            <Link href={link(s.id)} className="block rounded-xl border p-4">
              <span className="flex justify-between gap-2"><b>{s.name}</b><span className={debtCls(s.closing)}>{debtText(s.closing)}</span></span>
              <span className="mt-1 block text-sm text-slate-600">Đầu kỳ {vnd(s.opening)} · nhập {vnd(s.bought)} · trả {vnd(s.paid)}</span>
            </Link>
          </li>
        ))}
      </ul>
      <div className="hidden md:block">
        <Table>
          <thead><tr><Th>Nhà cung cấp</Th><Th>Điện thoại</Th><Th className="text-right">Nợ đầu kỳ</Th><Th className="text-right">Nhập trong kỳ</Th><Th className="text-right">Đã trả trong kỳ</Th><Th className="text-right">Nợ cuối kỳ</Th></tr></thead>
          <tbody>
            {rows.map((s) => (
              <tr key={s.id} className="hover:bg-leaf-50">
                <Td><Link href={link(s.id)} className="font-medium text-leaf-700 underline">{s.name}</Link>{!s.active && <span className="ml-2 text-xs text-slate-500">(ngừng lấy)</span>}</Td>
                <Td>{s.phone && <a href={`tel:${s.phone}`} className="hover:underline">{s.phone}</a>}</Td>
                <Td className={debtCls(s.opening)}>{debtText(s.opening)}</Td>
                <Td className="whitespace-nowrap text-right">{vnd(s.bought)}</Td>
                <Td className="whitespace-nowrap text-right">{vnd(s.paid)}</Td>
                <Td className={debtCls(s.closing)}>{debtText(s.closing)}</Td>
              </tr>
            ))}
            <tr className="font-semibold">
              <Td colSpan={2}>Tổng</Td>
              <Td className="text-right">{vnd(sum.opening)}</Td><Td className="text-right">{vnd(sum.bought)}</Td><Td className="text-right">{vnd(sum.paid)}</Td><Td className={debtCls(sum.closing)}>{debtText(sum.closing)}</Td>
            </tr>
          </tbody>
        </Table>
      </div>
      {all.length > rows.length && <Link href={`?${new URLSearchParams({ tu, den, an: "1" })}`} className="text-sm text-leaf-700 underline">Hiện cả {all.length - rows.length} nhà đã ngừng lấy hàng</Link>}

      <Card className="max-w-3xl p-4">
        <h2 className="mb-3 font-semibold">Thêm nhà cung cấp</h2>
        <form action={saveSupplier} className="grid gap-3 sm:grid-cols-2">
          <div><Label htmlFor="name">Tên</Label><Input id="name" name="name" required placeholder="Ví dụ: Cô Lan bán thịt" /></div>
          <div><Label htmlFor="phone">Điện thoại</Label><Input id="phone" name="phone" type="tel" /></div>
          <div><Label htmlFor="openingDebt">Nợ cũ trước khi dùng web</Label><MoneyInput id="openingDebt" name="openingDebt" placeholder="0" /></div>
          <div><Label htmlFor="note">Ghi chú</Label><Input id="note" name="note" placeholder="Bán gì, ở đâu" /></div>
          <div><Button>Thêm</Button></div>
        </form>
      </Card>
    </div>
  );
}
