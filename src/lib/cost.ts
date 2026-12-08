import { prisma } from "./prisma";
import { toDay, vnDay } from "./utils";

/** Giá mới nhất của từng nguyên liệu tính đến ngày `at` (mặc định: mới nhất) */
export async function latestPrices(at?: Date): Promise<Map<string, number>> {
  const rows = await prisma.ingredientPrice.findMany({
    where: at ? { date: { lte: at } } : undefined,
    orderBy: { date: "asc" },
    select: { ingredientId: true, price: true },
  });
  const map = new Map<string, number>();
  for (const r of rows) map.set(r.ingredientId, r.price); // asc -> bản ghi sau ghi đè = mới nhất
  return map;
}

/** Hệ số mua thêm vì hao hụt sơ chế: 1 / (1 − %hao hụt) */
export const wasteFactor = (pct: number) => 1 / (1 - Math.min(90, Math.max(0, pct)) / 100);
export async function wasteFactors() {
  const ings = await prisma.ingredient.findMany({ where: { wastePct: { gt: 0 } }, select: { id: true, wastePct: true } });
  return new Map(ings.map((i) => [i.id, wasteFactor(i.wastePct)]));
}

/** Trả về hàm tính tiền hàng 1 mâm theo danh sách món (nạp định mức + giá 1 lần, dùng cho nhiều đơn) */
export async function costCalculator(prices?: Map<string, number>) {
  const p = prices ?? (await latestPrices());
  const [recipes, waste] = await Promise.all([prisma.dishIngredient.findMany(), wasteFactors()]);
  const perDish = new Map<string, number>();
  for (const r of recipes) perDish.set(r.dishId, (perDish.get(r.dishId) ?? 0) + r.quantity * (waste.get(r.ingredientId) ?? 1) * (p.get(r.ingredientId) ?? 0));
  return { perDish, perMam: (dishIds: string[]) => dishIds.reduce((s, id) => s + (perDish.get(id) ?? 0), 0) };
}

/** Chốt giá vốn của đơn theo giá hiện tại; truyền `at` để tính lại theo giá của ngày đã chốt */
export async function lockOrderCost(orderId: string, at?: Date | null) {
  const o = await prisma.order.findUniqueOrThrow({ where: { id: orderId }, include: { dishes: true } });
  const calc = await costCalculator(at ? await latestPrices(toDay(vnDay(at))) : undefined);
  const cost = Math.round(calc.perMam(o.dishes.map((d) => d.dishId)) * o.mamCount);
  await prisma.order.update({ where: { id: orderId }, data: { lockedCost: cost, lockedAt: at ?? new Date() } });
  return cost;
}

/** Danh sách đi chợ: Σ(định mức × số mâm) gộp theo nguyên liệu cho các đơn trong ngày */
export async function shoppingList(day: Date, statuses: string[]) {
  const orders = await prisma.order.findMany({
    where: { eventDate: day, status: { in: statuses } },
    include: { dishes: { include: { dish: { include: { ingredients: { include: { ingredient: true } } } } } } },
    orderBy: { createdAt: "asc" },
  });
  const prices = await latestPrices(day);
  const agg = new Map<string, { id: string; name: string; unit: string; qty: number; price: number }>();
  for (const o of orders)
    for (const od of o.dishes)
      for (const di of od.dish.ingredients) {
        const cur = agg.get(di.ingredientId) ?? {
          id: di.ingredientId,
          name: di.ingredient.name,
          unit: di.ingredient.unit,
          qty: 0,
          price: prices.get(di.ingredientId) ?? 0,
        };
        cur.qty += di.quantity * wasteFactor(di.ingredient.wastePct) * o.mamCount;
        agg.set(di.ingredientId, cur);
      }
  const items = [...agg.values()]
    .map((i) => ({ ...i, total: i.qty * i.price }))
    .sort((a, b) => a.name.localeCompare(b.name, "vi"));
  return { orders, items, total: items.reduce((s, i) => s + i.total, 0) };
}
