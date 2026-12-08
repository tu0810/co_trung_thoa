"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { saveImage } from "@/lib/upload";
import { lockOrderCost } from "@/lib/cost";
import { ACTIVE_STATUSES, STATUS, timeOrNull, toDay, todayStr, vnd } from "@/lib/utils";
import { audit } from "@/lib/audit";
import { findIngredientByName, linkExtras } from "@/lib/shopping";

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
// Số tiền nhập dạng "15.000": bỏ hết dấu ngăn cách, chỉ giữ chữ số
const int = (fd: FormData, k: string) => Number(String(fd.get(k) ?? "").replace(/\D/g, "")) || 0;

// ---------- Nguyên liệu ----------
export async function saveIngredient(fd: FormData) {
  await requireAdmin();
  const id = str(fd, "id");
  const data = { name: str(fd, "name"), unit: str(fd, "unit") };
  if (!data.name || !data.unit) return;
  const loi = (m: string) => redirect(`/admin/nguyen-lieu?loi=${encodeURIComponent(m)}`);
  // Không phân biệt hoa thường: "Hành lá" và "hành lá" là một
  const dup = await findIngredientByName(data.name);
  if (dup && dup.id !== id) loi(`Đã có nguyên liệu "${dup.name}".`);
  if (id) {
    // Đổi đơn vị (vd kg -> gam) làm sai định mức, giá, phiếu nhập, tồn kho cũ vì các số đó vẫn theo đơn vị cũ
    const cur = await prisma.ingredient.findUniqueOrThrow({ where: { id }, include: { _count: { select: { dishes: true, purchases: true, prices: true, stockCounts: true } } } });
    const c = cur._count;
    if (cur.unit.toLowerCase() !== data.unit.toLowerCase() && c.dishes + c.purchases + c.prices + c.stockCounts > 0)
      loi(`"${cur.name}" đã có định mức, giá hoặc phiếu nhập theo ${cur.unit}, không đổi đơn vị được (số cũ sẽ sai). Muốn dùng đơn vị khác thì tạo nguyên liệu mới.`);
    await prisma.ingredient.update({ where: { id }, data: { ...data, trackStock: fd.get("trackStock") === "on", wastePct: Math.min(90, Math.max(0, int(fd, "wastePct"))) } });
  } else await prisma.ingredient.create({ data });
  await linkExtras();
  revalidatePath("/admin", "layout");
}

export async function deleteIngredient(fd: FormData) {
  await requireAdmin();
  const id = str(fd, "id");
  const used = (await prisma.dishIngredient.count({ where: { ingredientId: id } })) + (await prisma.purchaseLine.count({ where: { ingredientId: id } }));
  if (used) redirect(`/admin/nguyen-lieu?loi=${encodeURIComponent("Nguyên liệu đang có trong định mức món hoặc phiếu nhập, không xóa được")}`);
  await prisma.ingredient.delete({ where: { id } });
  revalidatePath("/admin/nguyen-lieu");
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
  if (!data.name) redirect(`/admin/mon?loi=${encodeURIComponent("Món phải có tên.")}`);
  const dup = await prisma.dish.findUnique({ where: { name: data.name } });
  if (dup && dup.id !== id) redirect(`/admin/mon?loi=${encodeURIComponent(`Đã có món "${data.name}".`)}`);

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
const fail = (back: string, msg: string): never => redirect(`${back}?loi=${encodeURIComponent(msg)}`);

/** Đọc và kiểm tra thông tin chung của đơn; sai thì quay lại trang `back` kèm thông báo */
function orderFields(fd: FormData, back: string) {
  const data = {
    customerName: str(fd, "customerName"),
    phone: str(fd, "phone").replace(/[\s.\-()]/g, ""),
    location: str(fd, "location"),
    eventDate: str(fd, "eventDate"),
    eventTime: timeOrNull(str(fd, "eventTime")),
    mamCount: int(fd, "mamCount"),
    pricePerMam: int(fd, "pricePerMam"),
    note: str(fd, "note") || null,
    status: str(fd, "status"),
  };
  if (!data.customerName || !data.phone || !data.location) fail(back, "Nhập đủ tên khách, số điện thoại và địa điểm.");
  if (!/^\+?\d{8,12}$/.test(data.phone)) fail(back, "Số điện thoại không hợp lệ.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data.eventDate) || isNaN(toDay(data.eventDate).getTime())) fail(back, "Ngày tổ chức không hợp lệ.");
  if (data.mamCount < 1) fail(back, "Số mâm phải từ 1 trở lên.");
  if (!STATUS[data.status]) fail(back, "Trạng thái không hợp lệ.");
  return { ...data, eventDate: toDay(data.eventDate) };
}

export async function updateOrder(fd: FormData) {
  await requireAdmin();
  const id = str(fd, "id");
  const data = orderFields(fd, `/admin/don/${id}`);
  const status = data.status;
  const before = await prisma.order.findUniqueOrThrow({ where: { id } });
  await prisma.order.update({ where: { id }, data });
  // Đổi ngày cỗ: phiếu chợ mua riêng cho đám này đi theo
  if (before.eventDate.getTime() !== data.eventDate.getTime()) await prisma.purchase.updateMany({ where: { orderId: id }, data: { forDate: data.eventDate } });
  if (before.status !== status) await audit(`Đổi trạng thái: ${STATUS[before.status]?.label} → ${STATUS[status]?.label}`, before.customerName, `/admin/don/${id}`);
  else await audit("Sửa đơn", before.customerName, `/admin/don/${id}`);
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
  const data = orderFields(fd, "/admin/don/moi");
  const status = data.status;
  const dishIds = [...new Set(fd.getAll("dishIds").map(String))];
  const o = await prisma.order.create({
    data: {
      ...data,
      templateId: str(fd, "templateId") || null,
      dishes: { create: dishIds.map((dishId) => ({ dishId })) },
    },
  });
  // Tiền cọc nhập lúc tạo đơn -> ghi thành một lần thu
  const deposit = int(fd, "deposit");
  if (deposit > 0) {
    await prisma.customerPayment.create({ data: { orderId: o.id, kind: "COC", amount: deposit, date: toDay(todayStr()), method: str(fd, "method") || "TIEN_MAT" } });
    await prisma.order.update({ where: { id: o.id }, data: { deposit } });
  }
  if (ACTIVE_STATUSES.includes(status)) await lockOrderCost(o.id);
  await audit("Tạo đơn", o.customerName, `/admin/don/${o.id}`);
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

/** Sửa tên / số tiền một khoản chi phí phát sinh của đơn */
export async function updateOrderExpense(fd: FormData) {
  await requireAdmin();
  const name = str(fd, "name");
  const amount = int(fd, "amount");
  if (!name || amount <= 0) return;
  const e = await prisma.orderExpense.update({ where: { id: str(fd, "id") }, data: { name, amount } });
  revalidatePath(`/admin/don/${e.orderId}`);
}

export async function deleteExpense(fd: FormData) {
  await requireAdmin();
  const e = await prisma.orderExpense.delete({ where: { id: str(fd, "id") } });
  revalidatePath(`/admin/don/${e.orderId}`);
}

// ---------- Phụ thu / giảm giá (tính vào tiền khách trả) ----------

/** Lưu lại tổng phụ thu − giảm giá vào đơn */
async function recalcCharges(orderId: string) {
  const r = await prisma.orderCharge.aggregate({ where: { orderId }, _sum: { amount: true } });
  return prisma.order.update({ where: { id: orderId }, data: { chargeTotal: r._sum.amount ?? 0 } });
}
// kind GIAM = giảm giá: lưu số âm
const signed = (fd: FormData) => (str(fd, "kind") === "GIAM" ? -1 : 1) * int(fd, "amount");
const chargeLabel = (amount: number) => (amount < 0 ? `giảm ${vnd(-amount)}` : `phụ thu ${vnd(amount)}`);

export async function addOrderCharge(fd: FormData) {
  await requireAdmin();
  const orderId = str(fd, "orderId");
  const name = str(fd, "name");
  const amount = signed(fd);
  if (!name || !amount) return;
  await prisma.orderCharge.create({ data: { orderId, name, amount } });
  const o = await recalcCharges(orderId);
  await audit(`Thêm ${chargeLabel(amount)}: ${name}`, o.customerName, `/admin/don/${orderId}`);
  revalidatePath("/admin", "layout");
}

export async function updateOrderCharge(fd: FormData) {
  await requireAdmin();
  const name = str(fd, "name");
  const amount = signed(fd);
  if (!name || !amount) return;
  const before = await prisma.orderCharge.findUniqueOrThrow({ where: { id: str(fd, "id") } });
  if (before.name === name && before.amount === amount) return;
  await prisma.orderCharge.update({ where: { id: before.id }, data: { name, amount } });
  const o = await recalcCharges(before.orderId);
  await audit(`Sửa ${chargeLabel(before.amount)} (${before.name}) → ${chargeLabel(amount)} (${name})`, o.customerName, `/admin/don/${o.id}`);
  revalidatePath("/admin", "layout");
}

export async function deleteOrderCharge(fd: FormData) {
  await requireAdmin();
  const c = await prisma.orderCharge.delete({ where: { id: str(fd, "id") } });
  const o = await recalcCharges(c.orderId);
  await audit(`Xóa ${chargeLabel(c.amount)}: ${c.name}`, o.customerName, `/admin/don/${o.id}`);
  revalidatePath("/admin", "layout");
}

export async function deleteOrder(fd: FormData) {
  await requireAdmin();
  const id = str(fd, "id");
  // Đơn đã có tiền thu hoặc công thợ: xóa sẽ mất sổ sách, nên chuyển sang Hủy
  const used = (await prisma.customerPayment.count({ where: { orderId: id } })) + (await prisma.workShift.count({ where: { orderId: id } }));
  if (used) fail(`/admin/don/${id}`, "Đơn đã có lần thu tiền hoặc công thợ nên không xóa được. Chuyển trạng thái sang Hủy để giữ sổ sách.");
  const o = await prisma.order.delete({ where: { id } });
  await audit("Xóa đơn", `${o.customerName}, ${o.mamCount} mâm`);
  revalidatePath("/admin/don");
  redirect("/admin/don");
}
