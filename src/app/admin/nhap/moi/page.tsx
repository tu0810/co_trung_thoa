import { purchaseFormData } from "@/lib/purchase-form-data";
import { shoppingDay } from "@/lib/shopping";
import { ACTIVE_STATUSES, todayStr } from "@/lib/utils";
import { PurchaseForm, type Line } from "@/components/purchase-form";

export default async function NewPurchase({ searchParams }: { searchParams: Promise<{ ngay?: string; dicho?: string; ncc?: string; bg?: string }> }) {
  const sp = await searchParams;
  const date = /^\d{4}-\d{2}-\d{2}$/.test(sp.ngay ?? "") ? sp.ngay! : todayStr();
  const data = await purchaseFormData();
  let lines: Line[] = [];
  let note = "";
  if (sp.dicho) {
    // Lấy sẵn các thứ còn thiếu trong danh sách đi chợ của ngày đó (gồm cả đồ thêm tay)
    const { rows } = await shoppingDay(date, sp.bg ? [...ACTIVE_STATUSES, "BAO_GIA", "MOI"] : ACTIVE_STATUSES);
    // Lấy theo số đã chỉnh trên bảng đi chợ (nếu có), bỏ dòng "không mua"
    const buy = rows.filter((r) => !r.skip && r.buy > 0.0001);
    note = buy.filter((r) => r.note).map((r) => `${r.name}: ${r.note}`).join("; ");
    lines = buy
      .map((r) => {
        const qty = Math.round(r.buy * 100) / 100;
        // r.id rỗng = đồ mới chưa có trong danh mục: lưu phiếu sẽ tự thêm nguyên liệu
        return { ingId: r.id ?? "", name: r.name, unit: r.unit, qty: String(qty).replace(".", ","), price: r.price || null, amount: r.price ? Math.round(qty * r.price) : null };
      });
  }
  return (
    <div className="max-w-5xl space-y-5">
      <h1 className="text-2xl font-bold">Tạo phiếu nhập</h1>
      {/* Ngày mua = hôm nay; mua cho cỗ ngày = ngày của danh sách đi chợ (mua trước hôm cỗ vẫn tính đúng) */}
      <PurchaseForm {...data} initial={{ date: todayStr(), forDate: date, orderId: "", supplierId: sp.ncc ?? "", note, paidNow: 0, lines }} />
    </div>
  );
}
