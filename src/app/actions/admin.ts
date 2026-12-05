"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { saveImage } from "@/lib/upload";
import { lockOrderCost } from "@/lib/cost";
import { ACTIVE_STATUSES, toDay } from "@/lib/utils";

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
// Số tiền nhập dạng "15.000": bỏ hết dấu ngăn cách, chỉ giữ chữ số
const int = (fd: FormData, k: string) => Number(String(fd.get(k) ?? "").replace(/\D/g, "")) || 0;

// ---------- Nguyên liệu ----------
export async function saveIngredient(fd: FormData) {
  await requireAdmin();
  const id = str(fd, "id");
  const data = { name: str(fd, "name"), unit: str(fd, "unit") };
  if (!data.name || !data.unit) return;
  if (id) await prisma.ingredient.update({ where: { id }, data });
  else await prisma.ingredient.create({ data });
  revalidatePath("/admin/nguyen-lieu");
}

export async function deleteIngredient(fd: FormData) {
  await requireAdmin();
  const id = str(fd, "id");
  const used = await prisma.dishIngredient.count({ where: { ingredientId: id } });
  if (used) redirect(`/admin/nguyen-lieu?loi=${encodeURIComponent("Nguyên liệu đang dùng trong định mức món, không xóa được")}`);
  await prisma.ingredient.delete({ where: { id } });
  revalidatePath("/admin/nguyen-lieu");
}

// ---------- Giá nguyên liệu theo ngày ----------
export async function savePrices(fd: FormData) {
  await requireAdmin();
  const date = toDay(str(fd, "date"));
  const ops = [];
  for (const [k, v] of fd.entries()) {
    if (!k.startsWith("p_") || String(v).trim() === "") continue;
    const ingredientId = k.slice(2);
    const price = int(fd, k);
    ops.push(
      prisma.ingredientPrice.upsert({
        where: { ingredientId_date: { ingredientId, date } },
        create: { ingredientId, date, price },
        update: { price },
      })
    );
  }
  await prisma.$transaction(ops);
  revalidatePath("/admin/gia");
}

/** Copy giá gần nhất trước ngày đó sang ngày đó (chỉ những nguyên liệu chưa có giá) */
export async function copyPreviousPrices(fd: FormData) {
  await requireAdmin();
  const date = toDay(str(fd, "date"));
  const [existing, before] = await Promise.all([
    prisma.ingredientPrice.findMany({ where: { date } }),
    prisma.ingredientPrice.findMany({ where: { date: { lt: date } }, orderBy: { date: "asc" } }),
  ]);
  const has = new Set(existing.map((e) => e.ingredientId));
  const last = new Map<string, number>();
  for (const b of before) last.set(b.ingredientId, b.price);
  const data = [...last].filter(([id]) => !has.has(id)).map(([ingredientId, price]) => ({ ingredientId, date, price }));
  if (data.length) await prisma.ingredientPrice.createMany({ data });
  revalidatePath("/admin/gia");
}

// ---------- Món ----------
export async function saveDish(fd: FormData) {
  await requireAdmin();
  const id = str(fd, "id");
  const image = await saveImage(fd.get("image"));
  const data = {
    name: str(fd, "name"),
    category: str(fd, "category") || null,
    description: str(fd, "description") || null,
    price: int(fd, "price"),
    ...(image ? { image } : {}),
  };
  // Định mức: các cặp ingId[] / qty[]
  const ingIds = fd.getAll("ingId").map(String);
  const qtys = fd.getAll("qty").map(Number);
  const recipe = new Map<string, number>();
  ingIds.forEach((ing, i) => { if (ing && qtys[i] > 0) recipe.set(ing, qtys[i]); });
  const rows = [...recipe].map(([ingredientId, quantity]) => ({ ingredientId, quantity }));

  if (id) {
    await prisma.$transaction([
      prisma.dish.update({ where: { id }, data }),
      prisma.dishIngredient.deleteMany({ where: { dishId: id } }),
      prisma.dishIngredient.createMany({ data: rows.map((r) => ({ ...r, dishId: id })) }),
    ]);
  } else {
    await prisma.dish.create({ data: { ...data, ingredients: { create: rows } } });
  }
  revalidatePath("/admin/mon");
  redirect("/admin/mon");
}

export async function deleteDish(fd: FormData) {
  await requireAdmin();
  const id = str(fd, "id");
  const used = (await prisma.mamTemplateDish.count({ where: { dishId: id } })) + (await prisma.orderDish.count({ where: { dishId: id } }));
  if (used) redirect(`/admin/mon?loi=${encodeURIComponent("Món đang có trong mâm mẫu hoặc đơn hàng, không xóa được")}`);
  await prisma.dish.delete({ where: { id } });
  revalidatePath("/admin/mon");
  redirect("/admin/mon");
}

// ---------- Mâm mẫu ----------
export async function saveTemplate(fd: FormData) {
  await requireAdmin();
  const id = str(fd, "id");
  const image = await saveImage(fd.get("image"));
  const data = {
    name: str(fd, "name"),
    description: str(fd, "description") || null,
    pricePerMam: int(fd, "pricePerMam"),
    active: fd.get("active") === "on",
    ...(image ? { image } : {}),
  };
  const dishIds = [...new Set(fd.getAll("dishIds").map(String))];
  if (id) {
    await prisma.$transaction([
      prisma.mamTemplate.update({ where: { id }, data }),
      prisma.mamTemplateDish.deleteMany({ where: { templateId: id } }),
      prisma.mamTemplateDish.createMany({ data: dishIds.map((dishId) => ({ dishId, templateId: id })) }),
    ]);
  } else {
    await prisma.mamTemplate.create({ data: { ...data, dishes: { create: dishIds.map((dishId) => ({ dishId })) } } });
  }
  revalidatePath("/admin/mam");
  redirect("/admin/mam");
}

export async function deleteTemplate(fd: FormData) {
  await requireAdmin();
  await prisma.mamTemplate.delete({ where: { id: str(fd, "id") } });
  revalidatePath("/admin/mam");
  redirect("/admin/mam");
}

// ---------- Đơn hàng ----------
export async function updateOrder(fd: FormData) {
  await requireAdmin();
  const id = str(fd, "id");
  const status = str(fd, "status");
  const before = await prisma.order.findUniqueOrThrow({ where: { id } });
  await prisma.order.update({
    where: { id },
    data: {
      customerName: str(fd, "customerName"),
      phone: str(fd, "phone"),
      location: str(fd, "location"),
      eventDate: toDay(str(fd, "eventDate")),
      mamCount: Math.max(1, int(fd, "mamCount")),
      pricePerMam: int(fd, "pricePerMam"),
      deposit: int(fd, "deposit"),
      paid: int(fd, "paid"),
      note: str(fd, "note") || null,
      status,
    },
  });
  // Chốt đơn (đã cọc / hoàn thành) lần đầu -> lưu cố định giá vốn theo giá lúc đó
  const o = await prisma.order.findUniqueOrThrow({ where: { id } });
  if (ACTIVE_STATUSES.includes(status) && o.lockedCost == null) await lockOrderCost(id);
  // Đã chốt mà đổi số mâm -> tính lại, vẫn theo giá của ngày chốt
  else if (o.lockedCost != null && o.mamCount !== before.mamCount) await lockOrderCost(id, o.lockedAt);
  revalidatePath("/admin", "layout");
}

export async function updateOrderDishes(fd: FormData) {
  await requireAdmin();
  const id = str(fd, "id");
  const dishIds = [...new Set(fd.getAll("dishIds").map(String))];
  const o = await prisma.order.findUniqueOrThrow({ where: { id }, include: { dishes: true } });
  const changed = o.dishes.length !== dishIds.length || o.dishes.some((d) => !dishIds.includes(d.dishId));
  await prisma.$transaction([
    prisma.orderDish.deleteMany({ where: { orderId: id } }),
    prisma.orderDish.createMany({ data: dishIds.map((dishId) => ({ dishId, orderId: id })) }),
  ]);
  if (changed && o.lockedCost != null) await lockOrderCost(id, o.lockedAt);
  revalidatePath(`/admin/don/${id}`);
}

/** Quản trị tự tạo đơn (khách gọi điện, gặp trực tiếp) */
export async function createOrder(fd: FormData) {
  await requireAdmin();
  const status = str(fd, "status");
  const dishIds = [...new Set(fd.getAll("dishIds").map(String))];
  const o = await prisma.order.create({
    data: {
      customerName: str(fd, "customerName"),
      phone: str(fd, "phone"),
      location: str(fd, "location"),
      eventDate: toDay(str(fd, "eventDate")),
      mamCount: Math.max(1, int(fd, "mamCount")),
      pricePerMam: int(fd, "pricePerMam"),
      deposit: int(fd, "deposit"),
      note: str(fd, "note") || null,
      status,
      templateId: str(fd, "templateId") || null,
      dishes: { create: dishIds.map((dishId) => ({ dishId })) },
    },
  });
  if (ACTIVE_STATUSES.includes(status)) await lockOrderCost(o.id);
  revalidatePath("/admin", "layout");
  redirect(`/admin/don/${o.id}`);
}

/** Đã gọi cho khách: đơn mới -> báo giá */
export async function markCalled(fd: FormData) {
  await requireAdmin();
  await prisma.order.updateMany({ where: { id: str(fd, "id"), status: "MOI" }, data: { status: "BAO_GIA" } });
  revalidatePath("/admin", "layout");
}

/** Chốt lại giá vốn theo giá nguyên liệu hiện tại (khi đã đổi món / số mâm) */
export async function relockOrderCost(fd: FormData) {
  await requireAdmin();
  const id = str(fd, "id");
  await lockOrderCost(id);
  revalidatePath(`/admin/don/${id}`);
}

export async function addExpense(fd: FormData) {
  await requireAdmin();
  const orderId = str(fd, "orderId");
  const name = str(fd, "name");
  const amount = int(fd, "amount");
  if (name && amount) await prisma.orderExpense.create({ data: { orderId, name, amount } });
  revalidatePath(`/admin/don/${orderId}`);
}

export async function deleteExpense(fd: FormData) {
  await requireAdmin();
  const e = await prisma.orderExpense.delete({ where: { id: str(fd, "id") } });
  revalidatePath(`/admin/don/${e.orderId}`);
}

export async function deleteOrder(fd: FormData) {
  await requireAdmin();
  await prisma.order.delete({ where: { id: str(fd, "id") } });
  revalidatePath("/admin/don");
  redirect("/admin/don");
}
