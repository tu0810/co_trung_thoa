import { prisma } from "./prisma";

/** Giá mới nhất của từng nguyên liệu tính đến ngày `at` (mặc định: mới nhất) */
export async function latestPrices(at?: Date): Promise<Map<string, number>> {
  const rows = await prisma.ingredientPrice.findMany({
    where: at ? { date: { lte: at } } : undefined,
    orderBy: { date: "asc" },
  });
  const map = new Map<string, number>();
  for (const r of rows) map.set(r.ingredientId, r.price); // asc -> bản ghi sau ghi đè = mới nhất
  return map;
}

/** Trả về hàm tính tiền hàng 1 mâm theo danh sách món (nạp định mức + giá 1 lần, dùng cho nhiều đơn) */
export async function costCalculator(prices?: Map<string, number>) {
  const p = prices ?? (await latestPrices());
  const recipes = await prisma.dishIngredient.findMany();
  const perDish = new Map<string, number>();
  for (const r of recipes) perDish.set(r.dishId, (perDish.get(r.dishId) ?? 0) + r.quantity * (p.get(r.ingredientId) ?? 0));
  return { perDish, perMam: (dishIds: string[]) => dishIds.reduce((s, id) => s + (perDish.get(id) ?? 0), 0) };
}

/** Tiền hàng cho 1 mâm gồm các món dishIds (theo giá mới nhất) */
export async function costPerMam(dishIds: string[]) {
  return (await costCalculator()).perMam(dishIds);
}

/** Chốt giá vốn của đơn theo giá hiện tại */
export async function lockOrderCost(orderId: string) {
  const o = await prisma.order.findUniqueOrThrow({ where: { id: orderId }, include: { dishes: true } });
  const cost = Math.round((await costPerMam(o.dishes.map((d) => d.dishId))) * o.mamCount);
  await prisma.order.update({ where: { id: orderId }, data: { lockedCost: cost, lockedAt: new Date() } });
  return cost;
}

/** Danh sách đi chợ: Σ(định mức × số mâm) gộp theo nguyên liệu cho các đơn trong ngày */
export async function shoppingList(day: Date, statuses: string[]) {
  const orders = await prisma.order.findMany({
    where: { eventDate: day, status: { in: statuses } },
    include: { dishes: { include: { dish: { include: { ingredients: { include: { ingredient: true } } } } } } },
    orderBy: { createdAt: "asc" },
  });
  const prices = await latestPrices();
  const agg = new Map<string, { name: string; unit: string; qty: number; price: number }>();
  for (const o of orders)
    for (const od of o.dishes)
      for (const di of od.dish.ingredients) {
        const cur = agg.get(di.ingredientId) ?? {
          name: di.ingredient.name,
          unit: di.ingredient.unit,
          qty: 0,
          price: prices.get(di.ingredientId) ?? 0,
        };
        cur.qty += di.quantity * o.mamCount;
        agg.set(di.ingredientId, cur);
      }
  const items = [...agg.values()]
    .map((i) => ({ ...i, total: i.qty * i.price }))
    .sort((a, b) => a.name.localeCompare(b.name, "vi"));
  return { orders, items, total: items.reduce((s, i) => s + i.total, 0) };
}
