import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { backfillPayments } from "./upgrade";

const prisma = new PrismaClient();
const DAY = 86400000;
const today = new Date(new Date().toISOString().slice(0, 10) + "T00:00:00.000Z");
const day = (offset: number) => new Date(today.getTime() + offset * DAY);

// [tên, đơn vị, giá gốc VNĐ]
const INGREDIENTS: [string, string, number][] = [
  ["Gà ta", "kg", 140000],
  ["Thịt lợn ba chỉ", "kg", 150000],
  ["Thịt lợn nạc vai", "kg", 140000],
  ["Chân giò", "kg", 120000],
  ["Thịt bò", "kg", 280000],
  ["Giò lụa", "kg", 200000],
  ["Tôm sú", "kg", 320000],
  ["Mực khô", "kg", 900000],
  ["Gạo nếp", "kg", 30000],
  ["Gấc", "quả", 40000],
  ["Đỗ xanh", "kg", 50000],
  ["Măng khô", "kg", 300000],
  ["Bóng bì", "kg", 250000],
  ["Miến dong", "kg", 90000],
  ["Nấm hương", "kg", 350000],
  ["Mộc nhĩ", "kg", 200000],
  ["Bánh đa nem", "tập", 15000],
  ["Su hào", "kg", 15000],
  ["Cà rốt", "kg", 20000],
  ["Cần tây", "kg", 30000],
  ["Hành lá, rau thơm", "bó", 5000],
  ["Lạc rang", "kg", 70000],
  ["Trái cây tráng miệng", "đĩa", 40000],
  ["Gia vị (mắm, muối, dầu...)", "phần", 15000],
];

// [tên, nhóm, giá bán tham khảo/mâm, mô tả, định mức cho 1 mâm]
const DISHES: [string, string, number, string, [string, number][]][] = [
  ["Gà luộc lá chanh", "Món chính", 250000, "Gà ta luộc vàng óng, chặt đĩa, kèm lá chanh", [["Gà ta", 1.2], ["Gia vị (mắm, muối, dầu...)", 0.5]]],
  ["Giò lụa", "Món chính", 80000, "Giò lụa thái miếng", [["Giò lụa", 0.3]]],
  ["Nem rán", "Món chính", 120000, "Nem rán giòn nhân thịt, miến, mộc nhĩ", [["Thịt lợn nạc vai", 0.3], ["Miến dong", 0.05], ["Mộc nhĩ", 0.02], ["Bánh đa nem", 1], ["Cà rốt", 0.1], ["Gia vị (mắm, muối, dầu...)", 0.5]]],
  ["Thịt bò xào cần", "Món chính", 150000, "Bò mềm xào cần tây", [["Thịt bò", 0.35], ["Cần tây", 0.2], ["Gia vị (mắm, muối, dầu...)", 0.3]]],
  ["Tôm rang thịt", "Món chính", 160000, "Tôm sú rang ba chỉ", [["Tôm sú", 0.3], ["Thịt lợn ba chỉ", 0.15], ["Gia vị (mắm, muối, dầu...)", 0.3]]],
  ["Canh măng chân giò", "Canh", 120000, "Măng khô ninh chân giò", [["Măng khô", 0.1], ["Chân giò", 0.5], ["Hành lá, rau thơm", 1]]],
  ["Canh bóng thập cẩm", "Canh", 130000, "Bóng bì, mực, nấm hương, rau củ", [["Bóng bì", 0.1], ["Mực khô", 0.03], ["Nấm hương", 0.02], ["Su hào", 0.3], ["Cà rốt", 0.2], ["Hành lá, rau thơm", 1]]],
  ["Nộm su hào", "Khai vị", 50000, "Nộm su hào cà rốt lạc rang", [["Su hào", 0.4], ["Cà rốt", 0.2], ["Lạc rang", 0.05], ["Hành lá, rau thơm", 1]]],
  ["Xôi gấc", "Xôi", 70000, "Xôi gấc đỏ may mắn", [["Gạo nếp", 0.6], ["Gấc", 0.5]]],
  ["Xôi đỗ xanh", "Xôi", 60000, "Xôi đỗ xanh dẻo thơm", [["Gạo nếp", 0.6], ["Đỗ xanh", 0.15]]],
  ["Tráng miệng hoa quả", "Tráng miệng", 50000, "Hoa quả theo mùa", [["Trái cây tráng miệng", 1]]],
];

const TEMPLATES: [string, string, number, string[]][] = [
  ["Mâm cỗ truyền thống", "Mâm cỗ quê đầy đủ cho đám hiếu, hỷ, giỗ", 1100000,
    ["Gà luộc lá chanh", "Giò lụa", "Nem rán", "Canh măng chân giò", "Nộm su hào", "Xôi gấc", "Tráng miệng hoa quả"]],
  ["Mâm cỗ cưới", "Mâm cỗ sang trọng cho tiệc cưới", 1500000,
    ["Gà luộc lá chanh", "Giò lụa", "Nem rán", "Thịt bò xào cần", "Tôm rang thịt", "Canh bóng thập cẩm", "Xôi gấc", "Tráng miệng hoa quả"]],
  ["Mâm cỗ tiết kiệm", "Mâm cỗ gọn nhẹ, giá tốt", 800000,
    ["Gà luộc lá chanh", "Giò lụa", "Canh măng chân giò", "Xôi đỗ xanh", "Tráng miệng hoa quả"]],
];

const CUSTOMERS = ["Nguyễn Văn An", "Trần Thị Bình", "Lê Văn Cường", "Phạm Thị Dung", "Hoàng Văn Em", "Vũ Thị Hoa", "Đỗ Văn Hùng", "Bùi Thị Lan", "Ngô Văn Minh", "Đặng Thị Nga"];
const PLACES = ["Thôn Đông, Vĩnh Ninh", "Thôn Đoài, Vĩnh Ninh", "Nhà văn hóa xã", "Thôn Trung, Vĩnh Ninh"];

// Random có seed để dữ liệu ổn định
let s = 42;
const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);

async function main() {
  await prisma.$transaction([
    prisma.auditLog.deleteMany(), prisma.stockCount.deleteMany(), prisma.workerPayment.deleteMany(), prisma.workShift.deleteMany(), prisma.worker.deleteMany(),
    prisma.expense.deleteMany(), prisma.customerPayment.deleteMany(),
    prisma.supplierPayment.deleteMany(), prisma.purchaseLine.deleteMany(), prisma.purchase.deleteMany(), prisma.supplier.deleteMany(),
    prisma.orderExpense.deleteMany(), prisma.orderDish.deleteMany(), prisma.order.deleteMany(),
    prisma.mamTemplateDish.deleteMany(), prisma.mamTemplate.deleteMany(), prisma.dishIngredient.deleteMany(),
    prisma.dish.deleteMany(), prisma.ingredientPrice.deleteMany(), prisma.ingredient.deleteMany(), prisma.user.deleteMany(),
  ]);

  await prisma.user.createMany({
    data: [
      { name: "Quản trị", email: "admin@covinhninh.vn", passwordHash: await bcrypt.hash("admin123", 10), role: "ADMIN" },
      { name: "Khách demo", email: "khach@covinhninh.vn", passwordHash: await bcrypt.hash("khach123", 10), role: "USER" },
      { name: "Nhân viên demo", email: "nhanvien@covinhninh.vn", passwordHash: await bcrypt.hash("nhanvien123", 10), role: "STAFF" },
    ],
  });

  // Nguyên liệu + giá 90 ngày gần nhất (dao động ±8%)
  const ing = new Map<string, string>();
  const basePrice = new Map<string, number>();
  for (const [name, unit, price] of INGREDIENTS) {
    const r = await prisma.ingredient.create({ data: { name, unit } });
    ing.set(name, r.id);
    basePrice.set(r.id, price);
    await prisma.ingredientPrice.createMany({
      data: Array.from({ length: 90 }, (_, i) => ({
        ingredientId: r.id,
        date: day(-89 + i),
        price: Math.round((price * (0.92 + rnd() * 0.16)) / 1000) * 1000,
      })),
    });
  }

  const dish = new Map<string, string>();
  for (const [name, category, price, description, recipe] of DISHES) {
    const r = await prisma.dish.create({
      data: { name, category, price, description, ingredients: { create: recipe.map(([n, q]) => ({ ingredientId: ing.get(n)!, quantity: q })) } },
    });
    dish.set(name, r.id);
  }

  const tpl: { id: string; price: number; dishIds: string[] }[] = [];
  for (const [name, description, pricePerMam, dishes] of TEMPLATES) {
    const dishIds = dishes.map((d) => dish.get(d)!);
    const r = await prisma.mamTemplate.create({
      data: { name, description, pricePerMam, dishes: { create: dishIds.map((dishId) => ({ dishId })) } },
    });
    tpl.push({ id: r.id, price: pricePerMam, dishIds });
  }

  // Giá vốn 1 mâm theo giá gốc (xấp xỉ, dùng cho đơn cũ)
  const recipes = await prisma.dishIngredient.findMany();
  const cost1 = (dishIds: string[]) =>
    recipes.filter((r) => dishIds.includes(r.dishId)).reduce((t, r) => t + r.quantity * basePrice.get(r.ingredientId)!, 0);

  // 30 đơn: quá khứ -> hoàn thành/hủy; tương lai -> đã cọc/báo giá
  for (let i = 0; i < 30; i++) {
    const offset = Math.round(-80 + rnd() * 100); // -80 .. +20 ngày
    const t = tpl[Math.floor(rnd() * tpl.length)];
    const mamCount = 5 + Math.floor(rnd() * 40);
    const past = offset < 0;
    const status = past ? (rnd() < 0.1 ? "HUY" : "HOAN_THANH") : rnd() < 0.7 ? "DA_COC" : "BAO_GIA";
    const total = t.price * mamCount;
    const deposit = status === "BAO_GIA" ? 0 : Math.round((total * 0.3) / 100000) * 100000;
    await prisma.order.create({
      data: {
        customerName: CUSTOMERS[i % CUSTOMERS.length],
        phone: "09" + String(10000000 + Math.floor(rnd() * 89999999)),
        eventDate: day(offset),
        location: PLACES[Math.floor(rnd() * PLACES.length)],
        mamCount,
        pricePerMam: t.price,
        deposit,
        paid: status === "HOAN_THANH" ? total - deposit : 0,
        status,
        templateId: t.id,
        lockedCost: past && status !== "HUY" ? Math.round(cost1(t.dishIds) * mamCount) : null,
        lockedAt: past ? day(offset - 3) : null,
        createdAt: day(offset - 10),
        dishes: { create: t.dishIds.map((dishId) => ({ dishId })) },
        expenses: {
          create: status === "BAO_GIA" ? [] : [
            { name: "Nhân công", amount: 300000 + mamCount * 20000 },
            { name: "Thuê bàn ghế, bát đĩa", amount: mamCount * 30000 },
          ],
        },
      },
    });
  }
  // Nhà cung cấp mẫu + phiếu nhập 10 ngày gần đây + vài lần trả tiền
  const sup = await Promise.all(
    [["Cô Lan bán thịt", ["Thịt lợn ba chỉ", "Thịt lợn nạc vai", "Chân giò", "Thịt bò"]], ["Anh Tuấn gà vịt", ["Gà ta"]], ["Hàng khô chợ huyện", ["Măng khô", "Miến dong", "Nấm hương", "Mộc nhĩ", "Gạo nếp"]]].map(
      async ([name, items]) => ({ id: (await prisma.supplier.create({ data: { name: name as string } })).id, items: items as string[] })
    )
  );
  for (let d = -10; d <= -1; d += 3)
    for (const sp of sup) {
      const lines = sp.items.map((n) => {
        const quantity = Math.round((2 + rnd() * 8) * 10) / 10;
        const unitPrice = Math.round((basePrice.get(ing.get(n)!)! * (0.95 + rnd() * 0.1)) / 1000) * 1000;
        return { ingredientId: ing.get(n)!, quantity, unitPrice, amount: Math.round(quantity * unitPrice) };
      });
      const total = lines.reduce((t, l) => t + l.amount, 0);
      await prisma.purchase.create({ data: { date: day(d), supplierId: sp.id, total, paidNow: rnd() < 0.3 ? total : 0, lines: { create: lines } } });
      for (const l of lines) await prisma.ingredientPrice.upsert({ where: { ingredientId_date: { ingredientId: l.ingredientId, date: day(d) } }, create: { ingredientId: l.ingredientId, date: day(d), price: l.unitPrice, source: "NHAP" }, update: { price: l.unitPrice, source: "NHAP" } });
    }
  await prisma.supplierPayment.createMany({ data: sup.map((sp, i) => ({ supplierId: sp.id, date: day(-2), amount: (i + 1) * 1000000, note: "Trả bớt" })) });
  // Tiền cọc / thanh toán của đơn mẫu -> lịch sử thu tiền
  await backfillPayments(prisma);
  console.log("Seed xong. Admin: admin@covinhninh.vn / admin123");
}

main().finally(() => prisma.$disconnect());
