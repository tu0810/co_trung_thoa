import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { purchaseFormData } from "@/lib/purchase-form-data";
import { deletePurchase } from "@/app/actions/purchases";
import { dayStr, fmtDate } from "@/lib/utils";
import { PurchaseForm } from "@/components/purchase-form";
import { ConfirmButton } from "@/components/confirm-button";
import { getSession } from "@/lib/auth";

export default async function EditPurchase({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const p = await prisma.purchase.findUnique({ where: { id }, include: { lines: { include: { ingredient: true } } } });
  if (!p) notFound();
  const data = await purchaseFormData(p.orderId);
  // Nhà đã ngừng dùng vẫn phải hiện trong phiếu cũ của nhà đó
  if (p.supplierId && !data.suppliers.some((s) => s.id === p.supplierId)) {
    const s = await prisma.supplier.findUniqueOrThrow({ where: { id: p.supplierId } });
    data.suppliers.push({ id: s.id, name: s.name });
  }
  return (
    <div className="max-w-5xl space-y-5">
      <h1 className="text-2xl font-bold">Phiếu nhập ngày {fmtDate(p.date)}</h1>
      <PurchaseForm
        {...data}
        initial={{
          id: p.id,
          date: dayStr(p.date),
          forDate: dayStr(p.forDate ?? p.date),
          orderId: p.orderId ?? "",
          supplierId: p.supplierId ?? "",
          note: p.note ?? "",
          paidNow: p.supplierId ? p.paidNow : 0,
          lines: p.lines.map((l) => ({ ingId: l.ingredientId, name: l.ingredient.name, unit: l.ingredient.unit, qty: String(l.quantity).replace(".", ","), price: l.unitPrice, amount: l.amount })),
        }}
      />
      {(await getSession())?.user.role === "ADMIN" && <form action={deletePurchase}>
        <input type="hidden" name="id" value={p.id} />
        <ConfirmButton message="Xóa phiếu nhập này? Công nợ và giá nguyên liệu sẽ tính lại." variant="ghost" className="text-brand-600">Xóa phiếu</ConfirmButton>
      </form>}
    </div>
  );
}
