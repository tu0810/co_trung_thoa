import { prisma } from "./prisma";
import { ACTIVE_STATUSES, toDay } from "./utils";
import { wasteFactor } from "./cost";

/**
 * Tồn kho của các nguyên liệu có theo dõi tồn, tính đến HẾT ngày trước `day` ("YYYY-MM-DD").
 * Tồn = số kiểm kê gần nhất (trước ngày đó) + hàng nhập sau lần kiểm − lượng dùng cho các cỗ (đã cọc / hoàn thành) sau lần kiểm.
 * Chưa từng kiểm kê thì tính từ 0.
 */
export async function stockBefore(day: string) {
  const end = toDay(day);
  const ings = await prisma.ingredient.findMany({
    where: { trackStock: true },
    include: { stockCounts: { where: { date: { lt: end } }, orderBy: [{ date: "desc" }, { createdAt: "desc" }], take: 1 } },
  });
  if (!ings.length) return new Map<string, { qty: number; lastCount: { date: Date; quantity: number } | null }>();
  const ids = ings.map((i) => i.id);
  const [lines, orders, extras] = await Promise.all([
    prisma.purchaseLine.findMany({ where: { ingredientId: { in: ids }, purchase: { date: { lt: end } } }, include: { purchase: { select: { date: true } } } }),
    prisma.order.findMany({
      where: { status: { in: ACTIVE_STATUSES }, eventDate: { lt: end } },
      select: { eventDate: true, mamCount: true, dishes: { select: { dish: { select: { ingredients: { where: { ingredientId: { in: ids } } } } } } } },
    }),
    prisma.shoppingExtra.findMany({ where: { ingredientId: { in: ids }, date: { lt: end } }, select: { ingredientId: true, date: true, quantity: true } }),
  ]);
  const out = new Map<string, { qty: number; lastCount: { date: Date; quantity: number } | null }>();
  for (const i of ings) {
    const c = i.stockCounts[0] ?? null;
    const after = (d: Date) => !c || d > c.date;
    let qty = c?.quantity ?? 0;
    for (const l of lines) if (l.ingredientId === i.id && after(l.purchase.date)) qty += l.quantity;
    const f = wasteFactor(i.wastePct);
    for (const o of orders)
      if (after(o.eventDate))
        for (const d of o.dishes) for (const r of d.dish.ingredients) if (r.ingredientId === i.id) qty -= r.quantity * f * o.mamCount;
    // Đồ thêm tay trong danh sách đi chợ cũng coi là đã dùng
    for (const e of extras) if (e.ingredientId === i.id && after(e.date)) qty -= e.quantity;
    out.set(i.id, { qty: Math.round(qty * 100) / 100, lastCount: c ? { date: c.date, quantity: c.quantity } : null });
  }
  return out;
}
