import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { ACTIVE_STATUSES, addDays, debtOf, fmtDate, orderTotal, toDay, todayStr, vnd } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Button, buttonVariants } from "@/components/ui/button";
import { PrintButton } from "@/components/print-button";
import { GetForm } from "@/components/get-form";

/** Phiếu bếp (tổng món cả ngày) + phiếu giao cho từng đơn, in được: mỗi phiếu giao một trang */
export default async function KitchenPage({ searchParams }: { searchParams: Promise<{ ngay?: string; don?: string }> }) {
  const sp = await searchParams;
  const ngay = /^\d{4}-\d{2}-\d{2}$/.test(sp.ngay ?? "") ? sp.ngay! : todayStr();
  const orders = await prisma.order.findMany({
    where: sp.don ? { id: sp.don } : { eventDate: toDay(ngay), status: { in: ACTIVE_STATUSES } },
    include: { dishes: { include: { dish: true } }, charges: { orderBy: { createdAt: "asc" } } },
  });
  // Đơn có giờ lên trước, sớm trước
  orders.sort((a, b) => (a.eventTime ?? "99").localeCompare(b.eventTime ?? "99"));
  const mam = orders.reduce((s, o) => s + o.mamCount, 0);
  const byDish = new Map<string, { name: string; category: string; mam: number; orders: number }>();
  for (const o of orders)
    for (const { dish } of o.dishes) {
      const r = byDish.get(dish.id) ?? { name: dish.name, category: dish.category ?? "Khác", mam: 0, orders: 0 };
      r.mam += o.mamCount;
      r.orders += 1;
      byDish.set(dish.id, r);
    }
  const dishes = [...byDish.values()].sort((a, b) => a.category.localeCompare(b.category, "vi") || a.name.localeCompare(b.name, "vi"));
  const single = !!sp.don;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2 print:hidden">
        <h1 className="mr-auto text-2xl font-bold">{single ? "Phiếu giao" : `Phiếu bếp và giao · ${fmtDate(toDay(ngay))}`}</h1>
        {!single && (
          <>
            <Link href={`?ngay=${addDays(ngay, -1)}`} className={buttonVariants({ variant: "outline", size: "sm" })}>← Hôm trước</Link>
            <GetForm className="flex gap-2"><Input type="date" name="ngay" defaultValue={ngay} className="w-40" /><Button size="sm" variant="outline">Xem</Button></GetForm>
            <Link href={`?ngay=${addDays(ngay, 1)}`} className={buttonVariants({ variant: "outline", size: "sm" })}>Hôm sau →</Link>
          </>
        )}
        <PrintButton />
      </div>
      {orders.length === 0 && <p className="text-slate-600">Không có cỗ nào đã cọc trong ngày này.</p>}

      {!single && orders.length > 0 && (
        <section className="rounded-xl border p-5 print:border-0 print:p-0">
          <h2 className="text-xl font-bold">Bếp · {fmtDate(toDay(ngay))} · {orders.length} cỗ · {mam} mâm</h2>
          <table className="mt-3 w-full text-sm">
            <thead><tr className="border-b text-left"><th className="py-2">Món</th><th>Nhóm</th><th className="text-right">Số mâm</th><th className="text-right">Số cỗ</th><th className="w-10 text-center">✓</th></tr></thead>
            <tbody>
              {dishes.map((d) => (
                <tr key={d.name} className="border-b border-slate-100">
                  <td className="py-2 font-medium">{d.name}</td><td className="text-slate-600">{d.category}</td>
                  <td className="text-right text-lg font-bold">{d.mam}</td><td className="text-right">{d.orders}</td><td className="text-center">☐</td>
                </tr>
              ))}
            </tbody>
          </table>
          <h3 className="mt-5 font-semibold">Thứ tự giao</h3>
          <ol className="mt-1 list-inside list-decimal text-sm leading-7">
            {orders.map((o) => <li key={o.id}><b>{o.eventTime ?? "Chưa có giờ"}</b> · {o.customerName} · {o.mamCount} mâm · {o.location}</li>)}
          </ol>
        </section>
      )}

      {orders.map((o, idx) => {
        const due = debtOf(o);
        return (
          <section key={o.id} className={`${single && idx === 0 ? "" : "break-before-page "}rounded-xl border p-5 print:border-0 print:p-0`}>
            <div className="flex flex-wrap items-start justify-between gap-3 border-b-2 border-leaf-700 pb-3">
              <div>
                <div className="text-sm text-slate-600">Phiếu giao cỗ</div>
                <h2 className="text-2xl font-bold">{o.customerName}</h2>
              </div>
              <div className="text-right">
                <div className="text-2xl font-bold">{o.eventTime ?? "--:--"}</div>
                <div className="text-sm">{fmtDate(o.eventDate)}</div>
              </div>
            </div>
            <dl className="mt-3 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
              <div><dt className="inline text-slate-600">Điện thoại: </dt><dd className="inline font-medium">{o.phone}</dd></div>
              <div><dt className="inline text-slate-600">Số mâm: </dt><dd className="inline text-lg font-bold">{o.mamCount}</dd></div>
              <div className="sm:col-span-2"><dt className="inline text-slate-600">Địa chỉ: </dt><dd className="inline font-medium">{o.location}</dd></div>
              {o.note && <div className="sm:col-span-2"><dt className="inline text-slate-600">Ghi chú: </dt><dd className="inline font-semibold text-brand-800">{o.note}</dd></div>}
            </dl>
            <h3 className="mt-4 font-semibold">Mỗi mâm {o.dishes.length} món</h3>
            <ol className="mt-1 list-inside list-decimal text-sm leading-7 sm:columns-2">{o.dishes.map(({ dish }) => <li key={dish.id}>{dish.name}</li>)}</ol>
            {o.charges.length > 0 && (
              <ul className="mt-3 text-sm">
                {o.charges.map((c) => <li key={c.id}>{c.amount < 0 ? "Giảm giá" : "Phụ thu"}: {c.name} {c.amount < 0 ? "−" : "+"}{vnd(Math.abs(c.amount))}</li>)}
              </ul>
            )}
            <div className="mt-4 flex flex-wrap justify-between gap-3 border-t pt-3 text-sm">
              <span>Tổng {vnd(orderTotal(o))} · đã thu {vnd(o.deposit + o.paid)}</span>
              <span className="text-base font-bold">{due > 0 ? `Thu khi giao: ${vnd(due)}` : "Đã thu đủ"}</span>
            </div>
            <div className="mt-6 grid grid-cols-2 gap-6 text-center text-sm text-slate-600">
              <div>Khách nhận<div className="h-14" /></div><div>Người giao<div className="h-14" /></div>
            </div>
          </section>
        );
      })}
    </div>
  );
}
