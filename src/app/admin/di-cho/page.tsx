import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { shoppingDay } from "@/lib/shopping";
import { forDateWhere } from "@/lib/purchases";
import { orderChoices } from "@/lib/purchase-form-data";
import { getSession } from "@/lib/auth";
import { addDays, dayStr, fmtDate, num, toDay, todayStr, vnd } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button, buttonVariants } from "@/components/ui/button";
import { Table, Td, Th } from "@/components/ui/table";
import { PrintButton } from "@/components/print-button";
import { StatusBadge } from "@/components/status-badge";
import { GetForm } from "@/components/get-form";
import { ShoppingQuickAdd } from "@/components/shopping-quick-add";
import { PurchaseDayList } from "@/components/shopping-edit";
import { FreshMark } from "@/components/fresh-guard";

export default async function ShoppingPage({ searchParams }: { searchParams: Promise<{ ngay?: string; bg?: string }> }) {
  const { ngay = todayStr(), bg = "" } = await searchParams;
  const statuses = bg ? ["DA_COC", "HOAN_THANH", "BAO_GIA", "MOI"] : ["DA_COC", "HOAN_THANH"];
  const [{ orders, rows, extras, prices, total, missingCount }, ings, purchases, session] = await Promise.all([
    shoppingDay(ngay, statuses),
    prisma.ingredient.findMany({ select: { id: true, name: true, unit: true }, orderBy: { name: "asc" } }),
    // Phiếu nhập "mua cho cỗ ngày" này (kể cả mua từ hôm trước) để sửa/xóa ngay tại đây
    prisma.purchase.findMany({
      where: forDateWhere(toDay(ngay)),
      include: { supplier: true, order: { select: { customerName: true } }, lines: { include: { ingredient: true }, orderBy: { id: "asc" } } },
      orderBy: [{ date: "asc" }, { createdAt: "asc" }],
    }),
    getSession(),
  ]);
  const orderOpts = purchases.length ? await orderChoices(purchases.map((p) => p.orderId)) : [];
  const mam = orders.reduce((s, o) => s + o.mamCount, 0);
  const q = (d: string) => `/admin/di-cho?ngay=${d}${bg ? "&bg=1" : ""}`;

  return (
    <div className="space-y-4">
      <FreshMark v={String(Date.now())} />
      <h1 className="text-2xl font-bold">Danh sách đi chợ · {fmtDate(toDay(ngay))}</h1>
      <div className="flex flex-wrap items-center gap-2 print:hidden">
        <Link href={q(addDays(ngay, -1))} className={buttonVariants({ variant: "outline", size: "sm" })}>← Hôm trước</Link>
        <GetForm className="flex items-center gap-2">
          <Input type="date" name="ngay" defaultValue={ngay} className="w-44" />
          <label className="flex items-center gap-1 text-sm"><input type="checkbox" name="bg" value="1" defaultChecked={!!bg} /> Gồm cả đơn báo giá</label>
          <Button size="sm" variant="outline">Xem</Button>
        </GetForm>
        <Link href={q(addDays(ngay, 1))} className={buttonVariants({ variant: "outline", size: "sm" })}>Hôm sau →</Link>
        <PrintButton />
        <Link href={`/admin/phieu-bep?ngay=${ngay}`} className={buttonVariants({ variant: "outline", size: "sm" })}>Phiếu bếp, giao</Link>
        {missingCount > 0 ? (
          <Link href={`/admin/nhap/moi?ngay=${ngay}&dicho=1${bg ? "&bg=1" : ""}`} className={buttonVariants({ size: "sm" })}>Mua xong: tạo phiếu nhập {missingCount} món còn thiếu</Link>
        ) : (
          <Link href={`/admin/nhap/moi?ngay=${ngay}`} className={buttonVariants({ variant: "outline", size: "sm" })}>Tạo phiếu nhập</Link>
        )}
      </div>

      <ShoppingQuickAdd
        date={ngay}
        ingredients={ings.map((i) => ({ name: i.name, unit: i.unit, price: prices.get(i.id) ?? 0 }))}
        extras={extras.map((e) => ({ id: e.id, name: e.name, unit: e.unit, quantity: e.quantity, price: e.price }))}
      />

      {purchases.length > 0 && (
        <section className="space-y-2 print:hidden">
          <h2 className="font-semibold">Đã mua cho cỗ ngày này · {purchases.length} phiếu · {vnd(purchases.reduce((s, p) => s + p.total, 0))}</h2>
          <PurchaseDayList
            isAdmin={session?.user.role === "ADMIN"}
            orders={orderOpts}
            purchases={purchases.map((p) => ({
              id: p.id,
              date: dayStr(p.date),
              forDate: dayStr(p.forDate ?? p.date),
              orderId: p.orderId ?? "",
              orderName: p.order?.customerName ?? "",
              supplier: p.supplier?.name ?? "Mua lẻ",
              hasSupplier: !!p.supplierId,
              total: p.total,
              paidNow: p.paidNow,
              lines: p.lines.map((l) => ({ id: l.id, name: l.ingredient.name, unit: l.ingredient.unit, quantity: l.quantity, amount: l.amount, unitPrice: l.unitPrice })),
            }))}
          />
          <p className="text-xs text-slate-500">Nhập sai thì bấm bút để sửa số lượng, thành tiền hoặc ngày mua, ngày cỗ, đám; thùng rác để xóa dòng. Đổi nhà cung cấp, trả ngay, thêm dòng thì bấm &quot;Mở phiếu&quot;. Công nợ, sổ quỹ, tồn kho, giá, chi phí và lãi từng đám tự tính lại.</p>
        </section>
      )}

      {orders.length > 0 && (
        <Card className="p-4 text-sm">
          <div className="mb-2 font-semibold">{orders.length} đơn · {mam} mâm</div>
          <ul className="space-y-1">
            {orders.map((o) => (
              <li key={o.id} className="flex flex-wrap items-center gap-2">
                <Link href={`/admin/don/${o.id}`} className="font-medium text-brand-700 underline">{o.customerName}</Link>
                <span>{o.mamCount} mâm · {o.location} · {o.dishes.map((d) => d.dish.name).join(", ")}</span>
                <StatusBadge s={o.status} />
              </li>
            ))}
          </ul>
        </Card>
      )}

      {rows.length === 0 ? (
        <p className="text-slate-500">Không có đơn nào trong ngày này. Vẫn có thể thêm đồ cần mua ở ô trên.</p>
      ) : (
        <>
          <Table>
            <thead>
              <tr><Th>#</Th><Th>Nguyên liệu</Th><Th className="text-right">Cần</Th><Th className="text-right print:hidden">Tồn kho</Th><Th className="text-right print:hidden">Đã nhập</Th><Th className="text-right">Còn thiếu</Th><Th>Đơn vị</Th><Th className="text-right">Đơn giá</Th><Th className="text-right">Thành tiền</Th><Th className="print:table-cell hidden">✓</Th></tr>
            </thead>
            <tbody>
              {rows.map((r, idx) => (
                <tr key={r.key} className={r.missing > 0.0001 ? "" : "text-slate-400"}>
                  <Td>{idx + 1}</Td>
                  <Td className="font-medium">
                    {r.name}
                    {r.extra > 0 && <span className="ml-2 rounded bg-amber-100 px-1.5 text-xs font-normal text-amber-800">{r.need > 0 ? `+${num(r.extra)} thêm` : "thêm"}</span>}
                  </Td>
                  <Td className="text-right">{num(r.need + r.extra)}</Td>
                  <Td className="text-right text-slate-600 print:hidden">{r.stock != null ? num(r.stock) : ""}</Td>
                  <Td className="text-right text-leaf-700 print:hidden">{r.bought ? num(r.bought) : ""}</Td>
                  <Td className="text-right font-semibold">{r.missing > 0.0001 ? num(r.missing) : "✓"}</Td>
                  <Td>{r.unit}</Td>
                  <Td className="text-right">{r.price ? vnd(r.price) : <span className="text-brand-600">chưa có giá</span>}</Td>
                  <Td className="text-right">{vnd(r.total)}</Td>
                  <Td className="print:table-cell hidden">☐</Td>
                </tr>
              ))}
              <tr>
                <Td colSpan={8} className="text-right font-semibold print:hidden">Tổng tiền hàng ước tính</Td><Td colSpan={6} className="hidden text-right font-semibold print:table-cell">Tổng tiền hàng ước tính</Td>
                <Td className="text-right text-lg font-bold text-amber-700">{vnd(total)}</Td>
              </tr>
            </tbody>
          </Table>
          <p className="text-xs text-slate-500">Cần = Σ (định mức món cho 1 mâm × số mâm) các đơn trong ngày, đã cộng hao hụt sơ chế, cộng đồ thêm tay (nhãn &quot;thêm&quot;). Tồn kho chỉ tính đồ có bật theo dõi tồn. Đã nhập = số lượng trên các phiếu nhập &quot;mua cho cỗ ngày&quot; này, kể cả mua từ hôm trước; dòng đã đủ hiện ✓ và mờ đi. Đơn giá lấy theo giá gần nhất tính đến ngày này (ngày đã nhập hàng thì là giá nhập), đồ chưa có giá lấy giá ước tính gõ tay. Đồ thêm tay trùng tên nhưng khác đơn vị với nguyên liệu thì không cộng chung.</p>
        </>
      )}
    </div>
  );
}
