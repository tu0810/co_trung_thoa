import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { costCalculator } from "@/lib/cost";
import { lastMonths, monthlyReport } from "@/lib/report";
import { profitReport, sumBy } from "@/lib/profit";
import { ACTIVE_STATUSES, cn, datePresets, fmtDate, money, qtyStr, toDay, todayStr, vnd } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Table, Td, Th } from "@/components/ui/table";
import { RangeFilter } from "@/components/range-filter";

const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "—");
const cell = "whitespace-nowrap text-right";

export default async function ReportPage({ searchParams }: { searchParams: Promise<{ tu?: string; den?: string }> }) {
  const sp = await searchParams;
  const month = datePresets()[2];
  const tu = sp.tu ?? month.tu;
  const den = sp.den ?? month.den;
  const range = { ...(tu ? { gte: toDay(tu) } : {}), ...(den ? { lte: toDay(den) } : {}) };
  const months = lastMonths(todayStr().slice(0, 7), 12);
  const [all, orders, lines, calc, perOrder] = await Promise.all([
    monthlyReport(months),
    prisma.order.findMany({ where: { status: { in: ACTIVE_STATUSES }, eventDate: range }, include: { dishes: { include: { dish: true } }, template: true } }),
    prisma.purchaseLine.findMany({ where: { purchase: { date: range } }, include: { ingredient: true, purchase: { include: { supplier: true } } } }),
    costCalculator(),
    profitReport(toDay(tu || "2000-01-01"), toDay(den || "2100-01-01")),
  ]);

  // Bỏ các tháng đầu chưa có số liệu gì
  const first = all.findIndex((r) => r.revenue || r.bought || r.labor || r.general || r.other || r.cashIn);
  const rows = first < 0 ? all.slice(-1) : all.slice(first);

  // Theo mâm mẫu
  const byTpl = new Map<string, { name: string; orders: number; mam: number; revenue: number; cost: number }>();
  for (const o of orders) {
    const k = o.template?.name ?? "Tự chọn món";
    const r = byTpl.get(k) ?? { name: k, orders: 0, mam: 0, revenue: 0, cost: 0 };
    r.orders++; r.mam += o.mamCount; r.revenue += o.pricePerMam * o.mamCount;
    r.cost += o.lockedCost ?? Math.round(calc.perMam(o.dishes.map((d) => d.dishId)) * o.mamCount);
    byTpl.set(k, r);
  }
  // Theo món: số mâm có món, giá vốn / giá bán tham khảo một mâm
  const byDish = new Map<string, { name: string; mam: number; price: number; cost: number }>();
  for (const o of orders)
    for (const { dish } of o.dishes) {
      const r = byDish.get(dish.id) ?? { name: dish.name, mam: 0, price: dish.price, cost: calc.perDish.get(dish.id) ?? 0 };
      r.mam += o.mamCount;
      byDish.set(dish.id, r);
    }
  // Theo nhà cung cấp và so giá cùng nguyên liệu giữa các nhà
  const bySup = new Map<string, { name: string; slips: Set<string>; total: number }>();
  const ingSup = new Map<string, { name: string; unit: string; sup: Map<string, { qty: number; amount: number }> }>();
  for (const l of lines) {
    const sname = l.purchase.supplier?.name ?? "Mua lẻ";
    const s = bySup.get(sname) ?? { name: sname, slips: new Set(), total: 0 };
    s.slips.add(l.purchaseId); s.total += l.amount; bySup.set(sname, s);
    const g = ingSup.get(l.ingredientId) ?? { name: l.ingredient.name, unit: l.ingredient.unit, sup: new Map() };
    const x = g.sup.get(sname) ?? { qty: 0, amount: 0 };
    x.qty += l.quantity; x.amount += l.amount; g.sup.set(sname, x); ingSup.set(l.ingredientId, g);
  }
  const compare = [...ingSup.values()].filter((g) => g.sup.size > 1).map((g) => ({ ...g, list: [...g.sup].map(([n, v]) => ({ n, avg: v.amount / v.qty })).sort((a, b) => a.avg - b.avg) }));
  const q = new URLSearchParams({ tu, den }).toString();
  const exportLink = (loai: string, label: string) => <a key={loai} href={`/admin/bao-cao/xuat?loai=${loai}&${q}`} className={buttonVariants({ variant: "outline", size: "sm" })}>{label}</a>;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Báo cáo</h1>

      <section className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">Lãi lỗ 12 tháng</h2>
          <a href="/admin/bao-cao/xuat?loai=thang" className={buttonVariants({ variant: "outline", size: "sm" })}>Xuất Excel</a>
        </div>
        <p className="max-w-3xl text-sm text-slate-600">
          Tính theo ngày cỗ, cộng từ bảng <b>lãi lỗ từng đám</b> bên dưới. <b>Lãi</b> = doanh thu − nguyên liệu − phụ kiện − công thợ − chi phí đơn − chi phí chung (gồm công và hàng mua không gắn cỗ nào).
          Nguyên liệu lấy theo phiếu chợ của đám; đám chưa có phiếu thì tạm tính theo định mức. <b>Lãi định mức</b> dùng tiền hàng định mức cho mọi đám, lệch nhiều với Lãi là dấu hiệu hao hụt hoặc định mức chưa đúng.
          <b> Tiền chợ thực chi</b> là tiền phiếu nhập theo ngày mua, kể cả hàng vào kho.
        </p>
        <Table>
          <thead>
            <tr><Th>Tháng</Th><Th className="text-right">Cỗ / mâm</Th><Th className="text-right">Doanh thu</Th><Th className="text-right">Nguyên liệu</Th><Th className="text-right">Phụ kiện</Th><Th className="text-right">Công thợ</Th><Th className="text-right">Chi phí đơn</Th><Th className="text-right">Chi phí chung</Th><Th className="text-right">Lãi</Th><Th className="text-right">Lãi định mức</Th><Th className="text-right">Tiền chợ thực chi</Th><Th className="text-right">Tiền khách trả</Th></tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.month}>
                <Td className="whitespace-nowrap font-medium">{r.month.slice(5)}/{r.month.slice(0, 4)}</Td>
                <Td className={cell}>{r.orders} / {r.mam}</Td>
                <Td className={cell}>{money(r.revenue)}</Td>
                <Td className={cell}>{money(r.ingredient)}</Td>
                <Td className={cell}>{money(r.accessory)}</Td>
                <Td className={cell}>{money(r.labor + r.looseLabor)}</Td>
                <Td className={cell}>{money(r.other)}</Td>
                <Td className={cell}>{money(r.general + r.unassigned)}</Td>
                <Td className={cn(cell, "font-semibold", r.profit < 0 && "text-brand-700")}>{money(r.profit)}</Td>
                <Td className={cn(cell, r.stdProfit < 0 && "text-brand-700")}>{money(r.stdProfit)}</Td>
                <Td className={cell}>{money(r.bought)}</Td>
                <Td className={cell}>{money(r.cashIn)}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
        <p className="text-xs text-slate-500">Đơn vị: đồng.</p>
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Chi tiết theo khoảng ngày</h2>
        <RangeFilter tu={tu} den={den} />
        <div className="flex flex-wrap gap-2">
          <span className="self-center text-sm text-slate-600">Xuất Excel:</span>
          {[["lai-dam", "Lãi từng đám"], ["don", "Đơn hàng"], ["thu-tien", "Thu tiền khách"], ["nhap", "Hàng nhập"], ["cong", "Công thợ"], ["chi-phi", "Chi phí chung"]].map(([k, l]) => exportLink(k, l))}
        </div>

        <Card className="p-4">
          <h3 className="mb-2 font-semibold">Lãi lỗ từng đám</h3>
          {perOrder.orders.length === 0 ? <p className="text-sm text-slate-600">Không có đám nào trong khoảng này.</p> : (
            <Table>
              <thead><tr><Th>Ngày</Th><Th>Khách</Th><Th className="text-right">Mâm</Th><Th className="text-right">Doanh thu</Th><Th className="text-right">Nguyên liệu</Th><Th className="text-right">Phụ kiện</Th><Th className="text-right">Công thợ</Th><Th className="text-right">Chi phí khác</Th><Th className="text-right">Lãi</Th><Th className="text-right">Biên</Th></tr></thead>
              <tbody>
                {perOrder.orders.map((o) => (
                  <tr key={o.id}>
                    <Td className="whitespace-nowrap">{fmtDate(o.eventDate)}</Td>
                    <Td><Link href={`/admin/don/${o.id}`} className="font-medium text-brand-700 underline">{o.customerName}</Link>{o.status === "HUY" && <span className="ml-1 text-xs text-slate-500">(hủy)</span>}</Td>
                    <Td className={cell}>{o.mamCount}</Td>
                    <Td className={cell}>{money(o.revenue)}</Td>
                    <Td className={cell}>{money(o.ingredient)}{!o.real && o.ingredient > 0 && <span title="Chưa có phiếu chợ, tạm tính theo định mức" className="ml-1 text-xs text-amber-600">ĐM</span>}{o.real && o.ingredient < o.stdCost / 2 && <span title="Tiền chợ chưa bằng nửa định mức: có thể thiếu phiếu nhập" className="ml-1 text-xs text-brand-700">thiếu phiếu?</span>}</Td>
                    <Td className={cell}>{money(o.accessory)}</Td>
                    <Td className={cell}>{money(o.labor)}</Td>
                    <Td className={cell}>{money(o.other)}</Td>
                    <Td className={cn(cell, "font-semibold", o.profit < 0 && "text-brand-700")}>{money(o.profit)}</Td>
                    <Td className={cell}>{pct(o.profit, o.revenue)}</Td>
                  </tr>
                ))}
                {(() => {
                  const t = sumBy(perOrder, () => "x").get("x")!;
                  const common = t.general + t.looseLabor + t.unassigned;
                  return (
                    <>
                      {common > 0 && <tr><Td colSpan={8} className="text-right text-slate-600">Chi phí chung, công và hàng không gắn cỗ</Td><Td className={cell}>−{money(common)}</Td><Td /></tr>}
                      <tr><Td colSpan={3} className="font-semibold">Cộng</Td><Td className={cell}>{money(t.revenue)}</Td><Td className={cell}>{money(t.ingredient)}</Td><Td className={cell}>{money(t.accessory)}</Td><Td className={cell}>{money(t.labor)}</Td><Td className={cell}>{money(t.other)}</Td><Td className={cn(cell, "font-bold", t.profit < 0 && "text-brand-700")}>{money(t.profit)}</Td><Td className={cell}>{pct(t.profit, t.revenue)}</Td></tr>
                    </>
                  );
                })()}
              </tbody>
            </Table>
          )}
          <p className="mt-2 text-xs text-slate-500">
            Nguyên liệu, phụ kiện lấy từ phiếu nhập &quot;mua cho cỗ ngày&quot; đó: phiếu chọn riêng đám thì tính hết cho đám, phiếu chung chia cho các đám trong ngày theo tiền hàng định mức.
            Phụ kiện là hàng không có trong định mức món (đá, túi, ga, đồ thêm tay...). Đồ khô có theo dõi tồn kho tính theo định mức vì lấy từ kho. ĐM = chưa có phiếu chợ, tạm tính theo định mức. &quot;thiếu phiếu?&quot; = tiền chợ chưa bằng nửa định mức, nên ghi đủ phiếu cho ngày cỗ đó.
          </p>
        </Card>

        <div className="grid gap-4 xl:grid-cols-2">
          <Card className="p-4">
            <h3 className="mb-2 font-semibold">Theo mâm</h3>
            <Table>
              <thead><tr><Th>Mâm</Th><Th className="text-right">Cỗ</Th><Th className="text-right">Mâm</Th><Th className="text-right">Doanh thu</Th><Th className="text-right">Lãi gộp</Th><Th className="text-right">Biên</Th></tr></thead>
              <tbody>
                {[...byTpl.values()].sort((a, b) => b.revenue - a.revenue).map((r) => (
                  <tr key={r.name}><Td>{r.name}</Td><Td className={cell}>{r.orders}</Td><Td className={cell}>{r.mam}</Td><Td className={cell}>{vnd(r.revenue)}</Td><Td className={cell}>{vnd(r.revenue - r.cost)}</Td><Td className={cell}>{pct(r.revenue - r.cost, r.revenue)}</Td></tr>
                ))}
              </tbody>
            </Table>
            <p className="mt-2 text-xs text-slate-500">Lãi gộp = doanh thu − tiền hàng (chưa trừ công thợ, chi phí).</p>
          </Card>

          <Card className="p-4">
            <h3 className="mb-2 font-semibold">Theo món</h3>
            <Table>
              <thead><tr><Th>Món</Th><Th className="text-right">Số mâm</Th><Th className="text-right">Giá bán / mâm</Th><Th className="text-right">Tiền hàng / mâm</Th><Th className="text-right">Biên</Th></tr></thead>
              <tbody>
                {[...byDish.values()].sort((a, b) => b.mam - a.mam).map((r) => (
                  <tr key={r.name}><Td>{r.name}</Td><Td className={cell}>{r.mam}</Td><Td className={cell}>{vnd(r.price)}</Td><Td className={cn(cell, r.cost > r.price && "text-brand-700")}>{vnd(r.cost)}</Td><Td className={cell}>{pct(r.price - r.cost, r.price)}</Td></tr>
                ))}
              </tbody>
            </Table>
            <p className="mt-2 text-xs text-slate-500">Giá bán là giá tham khảo của món, tiền hàng theo giá nguyên liệu mới nhất.</p>
          </Card>

          <Card className="p-4">
            <h3 className="mb-2 font-semibold">Theo nhà cung cấp</h3>
            {bySup.size === 0 ? <p className="text-sm text-slate-600">Chưa có phiếu nhập trong khoảng này.</p> : (
              <Table>
                <thead><tr><Th>Nhà cung cấp</Th><Th className="text-right">Số phiếu</Th><Th className="text-right">Tổng nhập</Th></tr></thead>
                <tbody>{[...bySup.values()].sort((a, b) => b.total - a.total).map((s) => <tr key={s.name}><Td>{s.name}</Td><Td className={cell}>{s.slips.size}</Td><Td className={cell}>{vnd(s.total)}</Td></tr>)}</tbody>
              </Table>
            )}
          </Card>

          <Card className="p-4">
            <h3 className="mb-2 font-semibold">So giá giữa các nhà</h3>
            {compare.length === 0 ? <p className="text-sm text-slate-600">Chưa có nguyên liệu nào mua từ hai nhà trở lên trong khoảng này.</p> : (
              <Table>
                <thead><tr><Th>Nguyên liệu</Th><Th>Rẻ nhất</Th><Th>Các nhà khác</Th></tr></thead>
                <tbody>
                  {compare.map((g) => (
                    <tr key={g.name}>
                      <Td className="font-medium">{g.name}</Td>
                      <Td className="whitespace-nowrap text-leaf-700">{g.list[0].n}: {vnd(g.list[0].avg)}/{g.unit}</Td>
                      <Td className="text-slate-600">{g.list.slice(1).map((x) => `${x.n}: ${vnd(x.avg)} (+${qtyStr(((x.avg - g.list[0].avg) / g.list[0].avg) * 100)}%)`).join("; ")}</Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </Card>
        </div>
      </section>
      <p className="text-sm text-slate-600">Cần thêm số liệu? Xem <Link href="/admin/nhat-ky" className="underline">Nhật ký</Link> để biết ai đã sửa gì.</p>
    </div>
  );
}
