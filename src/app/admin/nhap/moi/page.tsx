import { purchaseFormData } from "@/lib/purchase-form-data";
import { boughtOn } from "@/lib/purchases";
import { shoppingList } from "@/lib/cost";
import { ACTIVE_STATUSES, toDay, todayStr } from "@/lib/utils";
import { PurchaseForm, type Line } from "@/components/purchase-form";

export default async function NewPurchase({ searchParams }: { searchParams: Promise<{ ngay?: string; dicho?: string; ncc?: string }> }) {
  const sp = await searchParams;
  const date = /^\d{4}-\d{2}-\d{2}$/.test(sp.ngay ?? "") ? sp.ngay! : todayStr();
  const data = await purchaseFormData();
  let lines: Line[] = [];
  if (sp.dicho) {
    // Lấy sẵn các thứ còn thiếu trong danh sách đi chợ của ngày đó
    const [{ items }, bought] = await Promise.all([shoppingList(toDay(date), ACTIVE_STATUSES), boughtOn(date)]);
    lines = items
      .map((i) => ({ ...i, missing: i.qty - (bought.get(i.id) ?? 0) }))
      .filter((i) => i.missing > 0.0001)
      .map((i) => {
        const qty = Math.round(i.missing * 100) / 100;
        return { ingId: i.id, name: i.name, unit: i.unit, qty: String(qty).replace(".", ","), price: i.price || null, amount: i.price ? Math.round(qty * i.price) : null };
      });
  }
  return (
    <div className="max-w-5xl space-y-5">
      <h1 className="text-2xl font-bold">Tạo phiếu nhập</h1>
      <PurchaseForm {...data} initial={{ date, supplierId: sp.ncc ?? "", note: "", paidNow: 0, lines }} />
    </div>
  );
}

