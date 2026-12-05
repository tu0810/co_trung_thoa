import { prisma } from "./prisma";
import { costCalculator } from "./cost";
import { MONEY_STATUSES, orderMoney } from "./finance";
import { ACTIVE_STATUSES, dayStr, toDay } from "./utils";

export type MonthRow = {
  month: string; // YYYY-MM
  orders: number;
  mam: number;
  revenue: number; // doanh thu (đơn cọc/hoàn thành theo ngày cỗ + cọc giữ lại của đơn hủy)
  stdCost: number; // tiền hàng theo định mức
  bought: number | null; // tiền chợ thực chi theo phiếu nhập (null: tháng chưa dùng phiếu nhập)
  orderExp: number; // chi phí phát sinh ghi trong đơn
  labor: number; // tiền công thợ (theo ngày công)
  general: number; // chi phí chung
  stdProfit: number; // lãi theo định mức
  realProfit: number | null; // lãi theo thực chi
  cashIn: number; // tiền khách thực trả trong tháng (theo ngày thu)
};

/** Lãi lỗ theo tháng cho các tháng "YYYY-MM" (tăng dần) */
export async function monthlyReport(months: string[]): Promise<MonthRow[]> {
  if (!months.length) return [];
  const from = toDay(months[0] + "-01");
  const end = toDay(months.at(-1)! + "-01");
  end.setUTCMonth(end.getUTCMonth() + 1);
  const range = { gte: from, lt: end };
  const [orders, purchases, shifts, expenses, payments, calc] = await Promise.all([
    prisma.order.findMany({ where: { status: { in: MONEY_STATUSES }, eventDate: range }, include: { dishes: true, expenses: true } }),
    prisma.purchase.findMany({ where: { date: range }, select: { date: true, total: true } }),
    prisma.workShift.findMany({ where: { date: range }, select: { date: true, amount: true } }),
    prisma.expense.findMany({ where: { date: range }, select: { date: true, amount: true } }),
    prisma.customerPayment.findMany({ where: { date: range }, select: { date: true, amount: true, kind: true } }),
    costCalculator(),
  ]);
  const m = (d: Date) => dayStr(d).slice(0, 7);
  return months.map((month) => {
    const os = orders.filter((o) => m(o.eventDate) === month);
    let revenue = 0, stdCost = 0, orderExp = 0;
    for (const o of os) {
      // Công thợ tính riêng theo ngày công nên không cộng ở đây
      const x = orderMoney({ ...o, shifts: [] }, calc.perMam);
      revenue += x.revenue; stdCost += x.cost; orderExp += x.other;
    }
    const ps = purchases.filter((p) => m(p.date) === month);
    const bought = ps.length ? ps.reduce((s, p) => s + p.total, 0) : null;
    const labor = shifts.filter((s) => m(s.date) === month).reduce((s, x) => s + x.amount, 0);
    const general = expenses.filter((e) => m(e.date) === month).reduce((s, x) => s + x.amount, 0);
    const cashIn = payments.filter((p) => m(p.date) === month).reduce((s, p) => s + (p.kind === "HOAN" ? -p.amount : p.amount), 0);
    const fixed = orderExp + labor + general;
    return {
      month,
      orders: os.filter((o) => ACTIVE_STATUSES.includes(o.status)).length,
      mam: os.filter((o) => ACTIVE_STATUSES.includes(o.status)).reduce((s, o) => s + o.mamCount, 0),
      revenue, stdCost, bought, orderExp, labor, general, cashIn,
      stdProfit: revenue - stdCost - fixed,
      realProfit: bought == null ? null : revenue - bought - fixed,
    };
  });
}

/** n tháng gần nhất tính đến tháng `last` (YYYY-MM), tăng dần */
export function lastMonths(last: string, n: number) {
  const d = toDay(last + "-01");
  return Array.from({ length: n }, (_, i) => {
    const x = new Date(d);
    x.setUTCMonth(d.getUTCMonth() - (n - 1 - i));
    return dayStr(x).slice(0, 7);
  });
}
