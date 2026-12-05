import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { savePrices, copyPreviousPrices } from "@/app/actions/admin";
import { addDays, fmtDate, toDay, todayStr, vnd } from "@/lib/utils";
import { MoneyInput } from "@/components/ui/money-input";
import { Input } from "@/components/ui/input";
import { Button, buttonVariants } from "@/components/ui/button";
import { Table, Td, Th } from "@/components/ui/table";

export default async function PricesPage({ searchParams }: { searchParams: Promise<{ ngay?: string }> }) {
  const ngay = (await searchParams).ngay || todayStr();
  const date = toDay(ngay);
  const [ingredients, todays, before] = await Promise.all([
    prisma.ingredient.findMany({ orderBy: { name: "asc" } }),
    prisma.ingredientPrice.findMany({ where: { date } }),
    prisma.ingredientPrice.findMany({ where: { date: { lt: date } }, orderBy: { date: "asc" } }),
  ]);
  const cur = new Map(todays.map((p) => [p.ingredientId, p.price]));
  const prev = new Map<string, { price: number; date: Date }>();
  for (const b of before) prev.set(b.ingredientId, { price: b.price, date: b.date });
  const missing = ingredients.filter((i) => !cur.has(i.id)).length;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Giá nguyên liệu theo ngày</h1>
      <div className="flex flex-wrap items-center gap-2">
        <Link href={`?ngay=${addDays(ngay, -1)}`} className={buttonVariants({ variant: "outline", size: "sm" })}>← Hôm trước</Link>
        <form className="flex gap-2">
          <Input type="date" name="ngay" defaultValue={ngay} className="w-44" />
          <Button size="sm" variant="outline">Xem</Button>
        </form>
        <Link href={`?ngay=${addDays(ngay, 1)}`} className={buttonVariants({ variant: "outline", size: "sm" })}>Hôm sau →</Link>
        <form action={copyPreviousPrices}>
          <input type="hidden" name="date" value={ngay} />
          <Button size="sm" variant="secondary" disabled={missing === 0}>Copy giá hôm trước ({missing} chưa có giá)</Button>
        </form>
      </div>

      <form action={savePrices} className="space-y-3">
        <input type="hidden" name="date" value={ngay} />
        <Table>
          <thead>
            <tr><Th>Nguyên liệu</Th><Th>Đơn vị</Th><Th>Giá gần nhất trước đó</Th><Th>Giá ngày {fmtDate(date)} </Th><Th>Chênh lệch</Th></tr>
          </thead>
          <tbody>
            {ingredients.map((i) => {
              const p = prev.get(i.id);
              const c = cur.get(i.id);
              const diff = p && c != null ? c - p.price : null;
              return (
                <tr key={i.id}>
                  <Td className="font-medium">{i.name}</Td>
                  <Td>{i.unit}</Td>
                  <Td className="text-slate-500">{p ? `${vnd(p.price)} (${fmtDate(p.date)})` : "—"}</Td>
                  <Td><MoneyInput name={`p_${i.id}`} defaultValue={c} placeholder={p ? String(p.price) : ""} aria-label={`Giá ${i.name}`} className="w-36" /></Td>
                  <Td className={diff == null ? "" : diff > 0 ? "text-brand-600" : diff < 0 ? "text-green-700" : "text-slate-400"}>
                    {diff == null ? "" : (diff > 0 ? "+" : "") + vnd(diff)}
                  </Td>
                </tr>
              );
            })}
          </tbody>
        </Table>
        <Button>Lưu giá ngày {fmtDate(date)}</Button>
        <p className="text-xs text-slate-500">Ô để trống sẽ không lưu. Bấm Tab để nhảy nhanh giữa các ô.</p>
      </form>
    </div>
  );
}
