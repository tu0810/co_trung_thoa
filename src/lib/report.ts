import { prisma } from "./prisma";
import { profitReport, sumBy, type Totals } from "./profit";
import { ACTIVE_STATUSES, dayStr, toDay } from "./utils";

export type MonthRow = Totals & {
  month: string; // YYYY-MM
  orders: number;
  mam: number;
  bought: number; // tiền chợ thực chi theo ngày mua (phiếu nhập, kể cả hàng vào kho)
  cashIn: number; // tiền khách thực trả trong tháng (theo ngày thu)
};

/**
 * Lãi lỗ theo tháng cho các tháng "YYYY-MM" (tăng dần). Dùng chung cách tính với bảng lãi từng đám và trang Hôm nay:
 * lãi = Σ lãi từng đám − chi phí chung − công không gắn cỗ − hàng mua không gắn cỗ.
 */
export async function monthlyReport(months: string[]): Promise<MonthRow[]> {
  if (!months.length) return [];
  const from = toDay(months[0] + "-01");
  const end = toDay(months.at(-1)! + "-01");
  end.setUTCMonth(end.getUTCMonth() + 1);
  const last = new Date(end.getTime() - 86400000);
  const [report, purchases, payments] = await Promise.all([
    profitReport(from, last),
    prisma.purchase.findMany({ where: { date: { gte: from, lt: end } }, select: { date: true, total: true } }),
    prisma.customerPayment.findMany({ where: { date: { gte: from, lt: end } }, select: { date: true, amount: true, kind: true } }),
  ]);
  const m = (d: Date) => dayStr(d).slice(0, 7);
  const sums = sumBy(report, m);
  return months.map((month) => {
    const os = report.orders.filter((o) => m(o.eventDate) === month && ACTIVE_STATUSES.includes(o.status));
    return {
      ...(sums.get(month) ?? emptyTotals()),
      month,
      orders: os.length,
      mam: os.reduce((s, o) => s + o.mamCount, 0),
      bought: purchases.filter((p) => m(p.date) === month).reduce((s, p) => s + p.total, 0),
      cashIn: payments.filter((p) => m(p.date) === month).reduce((s, p) => s + (p.kind === "HOAN" ? -p.amount : p.amount), 0),
    };
  });
}

const emptyTotals = (): Totals => ({ revenue: 0, stdCost: 0, ingredient: 0, accessory: 0, labor: 0, other: 0, general: 0, looseLabor: 0, unassigned: 0, stdProfit: 0, profit: 0 });

/** n tháng gần nhất tính đến tháng `last` (YYYY-MM), tăng dần */
export function lastMonths(last: string, n: number) {
  const d = toDay(last + "-01");
  return Array.from({ length: n }, (_, i) => {
    const x = new Date(d);
    x.setUTCMonth(d.getUTCMonth() - (n - 1 - i));
    return dayStr(x).slice(0, 7);
  });
}
