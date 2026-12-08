import { prisma } from "@/lib/prisma";
import { addExpense, updateExpense, deleteExpense } from "@/app/actions/costs";
import { datePresets, dayStr, toDay, todayStr, vnd } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { MoneyInput } from "@/components/ui/money-input";
import { Table, Td, Th } from "@/components/ui/table";
import { ConfirmButton } from "@/components/confirm-button";
import { RangeFilter } from "@/components/range-filter";

const PRESET = ["Gas, than", "Xăng xe, vận chuyển", "Bát đĩa, đồ dùng hỏng", "Thuê kho, mặt bằng", "Điện nước", "Sửa chữa", "Quảng cáo"];

/** Chi phí chung: không thuộc riêng đơn nào, trừ vào lãi tháng */
export default async function ExpensesPage({ searchParams }: { searchParams: Promise<{ tu?: string; den?: string }> }) {
  const sp = await searchParams;
  const month = datePresets()[2];
  const tu = sp.tu ?? month.tu;
  const den = sp.den ?? month.den;
  const [list, cats] = await Promise.all([
    prisma.expense.findMany({ where: { date: { ...(tu ? { gte: toDay(tu) } : {}), ...(den ? { lte: toDay(den) } : {}) } }, orderBy: [{ date: "desc" }, { createdAt: "desc" }] }),
    prisma.expense.findMany({ distinct: ["category"], select: { category: true } }),
  ]);
  const total = list.reduce((s, e) => s + e.amount, 0);
  const byCat = new Map<string, number>();
  for (const e of list) byCat.set(e.category, (byCat.get(e.category) ?? 0) + e.amount);
  const options = [...new Set([...PRESET, ...cats.map((c) => c.category)])];

  return (
    <div className="max-w-5xl space-y-5">
      <h1 className="text-2xl font-bold">Chi phí chung</h1>
      <p className="text-sm text-slate-600">Các khoản không thuộc riêng cỗ nào: gas, xăng xe, bát đĩa vỡ, thuê kho... Chi phí riêng của một cỗ thì ghi trong đơn đó.</p>
      <Card className="p-4">
        <form key={list.length} action={addExpense} className="grid grid-cols-2 gap-3 sm:grid-cols-[150px_1fr_160px_1fr_auto] sm:items-end">
          <div><Label htmlFor="date">Ngày</Label><Input id="date" type="date" name="date" defaultValue={todayStr()} required /></div>
          <div><Label htmlFor="category">Khoản</Label><Input id="category" name="category" list="cats" required placeholder="Gõ hoặc chọn" /></div>
          <div><Label htmlFor="amount">Số tiền</Label><MoneyInput id="amount" name="amount" required /></div>
          <div><Label htmlFor="note">Ghi chú</Label><Input id="note" name="note" /></div>
          <Button>Thêm</Button>
          <datalist id="cats">{options.map((c) => <option key={c} value={c} />)}</datalist>
        </form>
      </Card>
      <RangeFilter tu={tu} den={den} />
      <div className="flex flex-wrap gap-2 text-sm">
        <span className="rounded-full bg-slate-100 px-3 py-1 font-semibold">Tổng {vnd(total)}</span>
        {[...byCat].sort((a, b) => b[1] - a[1]).map(([c, v]) => <span key={c} className="rounded-full border px-3 py-1">{c}: {vnd(v)}</span>)}
      </div>
      {list.length === 0 ? <p className="text-slate-600">Chưa có khoản nào trong khoảng này.</p> : (
        <Table>
          <thead><tr><Th>Ngày, khoản, số tiền, ghi chú (sửa xong bấm Lưu)</Th><Th /></tr></thead>
          <tbody>
            {list.map((e) => (
              <tr key={e.id}>
                <Td>
                  <form action={updateExpense} className="flex flex-wrap items-center gap-2">
                    <input type="hidden" name="id" value={e.id} />
                    <Input type="date" name="date" defaultValue={dayStr(e.date)} required aria-label="Ngày" className="w-40" />
                    <Input name="category" defaultValue={e.category} list="cats" required aria-label="Khoản" className="w-52" />
                    <MoneyInput name="amount" defaultValue={e.amount} required aria-label="Số tiền" className="w-36" />
                    <Input name="note" defaultValue={e.note ?? ""} aria-label="Ghi chú" className="min-w-32 flex-1" />
                    <Button size="sm" variant="outline">Lưu</Button>
                  </form>
                </Td>
                <Td className="w-14"><form action={deleteExpense}><input type="hidden" name="id" value={e.id} /><ConfirmButton message="Xóa khoản chi này?" size="sm" variant="ghost" className="text-brand-600">Xóa</ConfirmButton></form></Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </div>
  );
}
