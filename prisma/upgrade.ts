/**
 * Nâng cấp dữ liệu sau khi đổi cấu trúc (chạy lại nhiều lần vẫn an toàn): npm run db:upgrade
 * - Đơn cũ có "tiền cọc / đã thanh toán" nhưng chưa có lịch sử thu -> tạo các lần thu tương ứng.
 * - Phiếu nhập cũ chưa có "mua cho cỗ ngày" -> lấy bằng ngày nhập.
 * - Đồ đi chợ thêm tay chưa gắn nguyên liệu mà trùng tên + đơn vị với nguyên liệu có sẵn -> gắn vào (để trừ tồn kho đúng).
 */
import { PrismaClient } from "@prisma/client";
import { linkExtras } from "../src/lib/shopping";

const vnDay = (d: Date) => new Date(new Date(d.getTime() + 7 * 3600 * 1000).toISOString().slice(0, 10) + "T00:00:00.000Z");

export async function backfillPayments(prisma: PrismaClient) {
  const orders = await prisma.order.findMany({ where: { payments: { none: {} }, OR: [{ deposit: { gt: 0 } }, { paid: { gt: 0 } }] } });
  for (const o of orders) {
    const data = [];
    if (o.deposit > 0) data.push({ orderId: o.id, kind: "COC", amount: o.deposit, date: vnDay(o.lockedAt ?? o.createdAt), note: "Chuyển từ dữ liệu cũ" });
    if (o.paid > 0) data.push({ orderId: o.id, kind: "THANH_TOAN", amount: o.paid, date: o.eventDate, note: "Chuyển từ dữ liệu cũ" });
    await prisma.customerPayment.createMany({ data });
  }
  return orders.length;
}

if (require.main === module) {
  const prisma = new PrismaClient();
  backfillPayments(prisma)
    .then((n) => console.log(`Đã chuyển lịch sử thu tiền cho ${n} đơn.`))
    .then(() => prisma.$executeRaw`UPDATE "Purchase" SET "forDate" = "date" WHERE "forDate" IS NULL`)
    .then((n) => console.log(`Đã điền ngày cỗ cho ${n} phiếu nhập cũ.`))
    .then(() => linkExtras())
    .then((n) => console.log(`Đã nối ${n} đồ đi chợ thêm tay vào nguyên liệu.`))
    .finally(() => prisma.$disconnect());
}
