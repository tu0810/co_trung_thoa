import { prisma } from "./prisma";
import { latestPrices } from "./cost";
import { ACTIVE_STATUSES, addDays, dayStr, toDay, todayStr } from "./utils";

/** Dữ liệu chung cho form phiếu nhập */
export async function purchaseFormData(keepOrderId?: string | null) {
  const [ingredients, suppliers, prices, orders] = await Promise.all([
    prisma.ingredient.findMany({ orderBy: { name: "asc" } }),
    prisma.supplier.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
    latestPrices(),
    // Các đám để chọn "mua riêng cho đám": gần đây và sắp tới
    prisma.order.findMany({
      where: { OR: [{ status: { in: [...ACTIVE_STATUSES, "BAO_GIA"] }, eventDate: { gte: toDay(addDays(todayStr(), -60)), lte: toDay(addDays(todayStr(), 180)) } }, { id: keepOrderId ?? "" }] },
      select: { id: true, customerName: true, mamCount: true, eventDate: true },
      orderBy: { eventDate: "asc" },
    }),
  ]);
  return {
    ingredients: ingredients.map((i) => ({ id: i.id, name: i.name, unit: i.unit, price: prices.get(i.id) ?? 0 })),
    suppliers: suppliers.map((s) => ({ id: s.id, name: s.name })),
    orders: orders.map((o) => ({ id: o.id, date: dayStr(o.eventDate), label: `${o.customerName} (${o.mamCount} mâm)` })),
  };
}
