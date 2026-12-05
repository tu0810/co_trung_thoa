import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { costCalculator } from "@/lib/cost";
import { updateOrder, updateOrderDishes, relockOrderCost, addExpense, deleteExpense, deleteOrder } from "@/app/actions/admin";
import { mamByDay } from "@/lib/orders";
import { site } from "@/config/site";
import { ConfirmButton } from "@/components/confirm-button";
import { ACTIVE_STATUSES, STATUS, dayStr, fmtDate, vnd } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { Button, buttonVariants } from "@/components/ui/button";
import { Table, Td, Th } from "@/components/ui/table";
import { DishPicker } from "@/components/dish-picker";
import { StatusBadge } from "@/components/status-badge";

export default async function OrderDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const o = await prisma.order.findUnique({ where: { id }, include: { dishes: true, expenses: true, template: true } });
  if (!o) notFound();
  const [dishes, calc] = await Promise.all([prisma.dish.findMany({ orderBy: [{ category: "asc" }, { name: "asc" }] }), costCalculator()]);

  const revenue = o.pricePerMam * o.mamCount;
  const estCost = Math.round(calc.perMam(o.dishes.map((d) => d.dishId)) * o.mamCount);
  const cost = o.lockedCost ?? estCost;
  const other = o.expenses.reduce((s, e) => s + e.amount, 0);
  const profit = revenue - cost - other;
  const debt = revenue - o.deposit - o.paid;
  // Tổng mâm ngày đó nếu nhận cả đơn này
  const dayMam = ((await mamByDay(o.eventDate, o.eventDate)).get(dayStr(o.eventDate)) ?? 0) + (ACTIVE_STATUSES.includes(o.status) ? 0 : o.mamCount);

  return (
    <div className="max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <Link href="/admin/don" className="text-sm text-slate-500">← Đơn hàng</Link>
        <h1 className="text-2xl font-bold">{o.customerName} · {fmtDate(o.eventDate)}</h1>
        <StatusBadge s={o.status} />
        {o.template && <span className="text-sm text-slate-500">({o.template.name})</span>}
      </div>
      <div className="flex flex-wrap gap-2">
        <a href={`tel:${o.phone}`} className={buttonVariants({ className: "h-11" })}>Gọi {o.phone}</a>
        <Link href={`/bao-gia/${o.id}`} target="_blank" className={buttonVariants({ variant: "outline", className: "h-11" })}>Phiếu báo giá</Link>
      </div>
      {o.status !== "HUY" && dayMam > site.maxMamPerDay && (
        <p className="rounded-lg bg-brand-50 p-3 text-sm text-brand-800">Ngày này có {dayMam} mâm tính cả đơn này, quá mức {site.maxMamPerDay} mâm.</p>
      )}

      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {[
          ["Doanh thu", revenue, "text-brand-700"],
          [o.lockedCost != null ? "Tiền hàng (đã chốt)" : "Tiền hàng (ước tính)", cost, "text-amber-600"],
          ["Chi phí khác", other, "text-slate-600"],
          ["Lãi", profit, profit >= 0 ? "text-green-700" : "text-brand-700"],
          ["Còn phải thu", debt, "text-brand-700"],
        ].map(([l, v, c]) => (
          <Card key={l as string} className="p-3">
            <div className="text-xs text-slate-500">{l}</div>
            <div className={`text-lg font-bold ${c}`}>{vnd(v as number)}</div>
          </Card>
        ))}
      </div>
      {o.lockedCost != null && (
        <form action={relockOrderCost} className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
          <input type="hidden" name="id" value={o.id} />
          Giá vốn chốt lúc {o.lockedAt ? fmtDate(o.lockedAt) : "?"}. Theo giá hiện tại: {vnd(estCost)}.
          <Button size="sm" variant="outline">Chốt lại theo giá hiện tại</Button>
        </form>
      )}

      <Card className="p-4">
        <div className="mb-3 font-semibold">Thông tin đơn</div>
        <form action={updateOrder} className="grid gap-3 sm:grid-cols-3">
          <input type="hidden" name="id" value={o.id} />
          <div><Label>Tên khách</Label><Input name="customerName" defaultValue={o.customerName} required /></div>
          <div><Label>SĐT</Label><Input name="phone" defaultValue={o.phone} required /></div>
          <div><Label>Ngày tổ chức</Label><Input type="date" name="eventDate" defaultValue={dayStr(o.eventDate)} required /></div>
          <div className="sm:col-span-2"><Label>Địa điểm</Label><Input name="location" defaultValue={o.location} required /></div>
          <div>
            <Label>Trạng thái</Label>
            <Select key={o.status} name="status" defaultValue={o.status}>
              {Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </Select>
          </div>
          <div><Label>Số mâm</Label><Input type="number" name="mamCount" min={1} defaultValue={o.mamCount} /></div>
          <div><Label>Giá bán / mâm (đ)</Label><Input type="number" name="pricePerMam" min={0} step={1000} defaultValue={o.pricePerMam} /></div>
          <div />
          <div><Label>Tiền cọc (đ)</Label><Input type="number" name="deposit" min={0} step={1000} defaultValue={o.deposit} /></div>
          <div><Label>Đã thanh toán thêm (đ)</Label><Input type="number" name="paid" min={0} step={1000} defaultValue={o.paid} /></div>
          <div />
          <div className="sm:col-span-3"><Label>Ghi chú</Label><Textarea name="note" defaultValue={o.note ?? ""} /></div>
          <div className="sm:col-span-3 flex items-center gap-3">
            <Button>Lưu thông tin</Button>
            <span className="text-xs text-slate-500">Chuyển sang “Đã cọc” / “Hoàn thành” lần đầu sẽ tự chốt giá vốn theo giá nguyên liệu hiện tại.</span>
          </div>
        </form>
      </Card>

      <Card className="p-4">
        <div className="mb-3 font-semibold">Món trong đơn (sửa theo yêu cầu khách)</div>
        <form action={updateOrderDishes} className="space-y-3">
          <input type="hidden" name="id" value={o.id} />
          <DishPicker
            dishes={dishes.map((d) => ({ id: d.id, name: d.name, category: d.category, cost: calc.perDish.get(d.id) ?? 0 }))}
            initial={o.dishes.map((d) => d.dishId)}
          />
          <Button variant="outline">Lưu món</Button>
        </form>
      </Card>

      <Card className="space-y-3 p-4">
        <div className="font-semibold">Chi phí phát sinh</div>
        <Table>
          <thead><tr><Th>Khoản</Th><Th className="text-right">Số tiền</Th><Th></Th></tr></thead>
          <tbody>
            {o.expenses.map((e) => (
              <tr key={e.id}>
                <Td>{e.name}</Td>
                <Td className="text-right">{vnd(e.amount)}</Td>
                <Td className="w-16">
                  <form action={deleteExpense}><input type="hidden" name="id" value={e.id} /><Button size="sm" variant="ghost" className="text-brand-600">Xóa</Button></form>
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
        <form action={addExpense} className="flex flex-wrap gap-2">
          <input type="hidden" name="orderId" value={o.id} />
          <Input name="name" placeholder="Nhân công, thuê bàn ghế, vận chuyển..." required className="max-w-sm" list="expense-names" />
          <datalist id="expense-names"><option value="Nhân công" /><option value="Thuê bàn ghế, bát đĩa" /><option value="Vận chuyển" /><option value="Gas, than" /></datalist>
          <Input name="amount" type="number" min={0} step={1000} placeholder="Số tiền" required className="w-40" />
          <Button variant="outline">Thêm</Button>
        </form>
      </Card>

      <form action={deleteOrder}>
        <input type="hidden" name="id" value={o.id} />
        <ConfirmButton message="Xóa hẳn đơn này? Không lấy lại được." variant="ghost" className="text-brand-600">Xóa đơn</ConfirmButton>
      </form>
    </div>
  );
}
