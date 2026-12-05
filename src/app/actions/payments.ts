"use server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getSession, requireAdmin } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { PAY_KIND as KIND, PAY_METHOD as METHOD, toDay, todayStr, vnd } from "@/lib/utils";

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const money = (fd: FormData, k: string) => Number(String(fd.get(k) ?? "").replace(/\D/g, "")) || 0;

/** Tính lại tổng cọc / đã thanh toán của đơn từ các lần thu */
export async function recalcOrderMoney(orderId: string) {
  const ps = await prisma.customerPayment.findMany({ where: { orderId } });
  const sum = (k: string) => ps.filter((p) => p.kind === k).reduce((s, p) => s + p.amount, 0);
  await prisma.order.update({ where: { id: orderId }, data: { deposit: sum("COC"), paid: sum("THANH_TOAN") - sum("HOAN") } });
}

export async function addCustomerPayment(fd: FormData) {
  await requireAdmin();
  const orderId = str(fd, "orderId");
  const amount = money(fd, "amount");
  const kind = KIND[str(fd, "kind")] ? str(fd, "kind") : "THANH_TOAN";
  if (amount <= 0) return;
  const s = await getSession();
  const d = str(fd, "date");
  await prisma.customerPayment.create({
    data: { orderId, amount, kind, method: METHOD[str(fd, "method")] ? str(fd, "method") : "TIEN_MAT", note: str(fd, "note") || null, date: toDay(/^\d{4}-\d{2}-\d{2}$/.test(d) ? d : todayStr()), createdBy: s?.user.name ?? null },
  });
  await recalcOrderMoney(orderId);
  const o = await prisma.order.findUnique({ where: { id: orderId } });
  // Nhận cọc lần đầu cho đơn mới / báo giá -> chuyển sang Đã cọc (chốt giá vốn ở updateOrder khi lưu)
  if (o && kind === "COC" && (o.status === "MOI" || o.status === "BAO_GIA")) {
    const { lockOrderCost } = await import("@/lib/cost");
    await prisma.order.update({ where: { id: orderId }, data: { status: "DA_COC" } });
    if (o.lockedCost == null) await lockOrderCost(orderId);
  }
  await audit(`${KIND[kind]} ${vnd(amount)}`, o?.customerName, `/admin/don/${orderId}`);
  revalidatePath("/admin", "layout");
}

export async function deleteCustomerPayment(fd: FormData) {
  await requireAdmin();
  const p = await prisma.customerPayment.delete({ where: { id: str(fd, "id") }, include: { order: true } });
  await recalcOrderMoney(p.orderId);
  await audit(`Xóa lần thu ${vnd(p.amount)}`, p.order.customerName, `/admin/don/${p.orderId}`);
  revalidatePath("/admin", "layout");
}
