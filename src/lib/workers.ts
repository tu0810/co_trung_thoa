import { prisma } from "./prisma";

/** Công nợ thợ: nợ cũ + tiền công − đã trả. Kèm số buổi và tiền công trong khoảng [from, to]. */
export async function workerBalances(from: Date | null, to: Date | null) {
  const [workers, shifts, pays] = await Promise.all([
    prisma.worker.findMany({ orderBy: { name: "asc" } }),
    prisma.workShift.findMany({ select: { workerId: true, date: true, amount: true } }),
    prisma.workerPayment.findMany({ select: { workerId: true, amount: true } }),
  ]);
  const inRange = (d: Date) => (!from || d >= from) && (!to || d <= to);
  return workers.map((w) => {
    const my = shifts.filter((s) => s.workerId === w.id);
    const earned = my.reduce((t, s) => t + s.amount, 0);
    const paid = pays.filter((p) => p.workerId === w.id).reduce((t, p) => t + p.amount, 0);
    const period = my.filter((s) => inRange(s.date));
    return { ...w, owed: w.openingDebt + earned - paid, periodShifts: period.length, periodAmount: period.reduce((t, s) => t + s.amount, 0) };
  });
}
