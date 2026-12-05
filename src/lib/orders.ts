import { prisma } from "./prisma";
import { ACTIVE_STATUSES, dayStr } from "./utils";

/** Tổng số mâm đã nhận (đã cọc + hoàn thành) theo từng ngày, khóa "YYYY-MM-DD" */
export async function mamByDay(from: Date, to: Date) {
  const rows = await prisma.order.groupBy({
    by: ["eventDate"],
    where: { status: { in: ACTIVE_STATUSES }, eventDate: { gte: from, lte: to } },
    _sum: { mamCount: true },
  });
  return new Map(rows.map((r) => [dayStr(r.eventDate), r._sum.mamCount ?? 0]));
}
