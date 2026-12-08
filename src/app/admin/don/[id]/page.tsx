import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { costCalculator } from "@/lib/cost";
import { updateOrder, updateOrderDishes, relockOrderCost, addExpense, updateOrderExpense, deleteExpense, deleteOrder, addOrderCharge, updateOrderCharge, deleteOrderCharge } from "@/app/actions/admin";
import { mamByDay } from "@/lib/orders";
import { site } from "@/config/site";
import { ConfirmButton } from "@/components/confirm-button";
import { ACTIVE_STATUSES, PAY_KIND, PAY_METHOD, STATUS, dayStr, fmtDate, orderTotal, todayStr, vnd } from "@/lib/utils";
import { orderMoney } from "@/lib/finance";
import { profitReport } from "@/lib/profit";
import { addCustomerPayment, deleteCustomerPayment } from "@/app/actions/payments";
import { deleteShift } from "@/app/actions/costs";
import { ShiftForm } from "@/components/shift-form";
import { Card } from "@/components/ui/card";
import { MoneyInput } from "@/components/ui/money-input";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { Button, buttonVariants } from "@/components/ui/button";
import { Table, Td, Th } from "@/components/ui/table";
import { DishPicker } from "@/components/dish-picker";
import { StatusBadge } from "@/components/status-badge";

export default async function OrderDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ loi?: string }> }) {
  const { id } = await params;
  const { loi } = await searchParams;
  const o = await prisma.order.findUnique({ where: { id }, include: { dishes: true, expenses: true, charges: { orderBy: { createdAt: "asc" } }, template: true, payments: { orderBy: [{ date: "asc" }, { createdAt: "asc" }] }, shifts: { include: { worker: true } } } });
  if (!o) notFound();
  const [dishes, calc, workers, report] = await Promise.all([
    prisma.dish.findMany({ orderBy: [{ category: "asc" }, { name: "asc" }] }),
    costCalculator(),
    prisma.worker.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
    profitReport(o.eventDate, o.eventDate),
  ]);
  // Lãi của đám: cùng cách tính với Báo cáo (tiền chợ thật nếu đã có phiếu, chưa có thì theo định mức)
  const pr = report.orders.find((x) => x.id === o.id);

  const estCost = Math.round(calc.perMam(o.dishes.map((d) => d.dishId)) * o.mamCount);
  const { revenue, cost, other } = orderMoney(o, calc.perMam);
  const total = orderTotal(o);
  const received = o.deposit + o.paid;
  // Đơn chưa chốt (mới, báo giá): lãi dự kiến theo định mức để cân nhắc giá
  const draftProfit = total - estCost - other;
  const debt = total - received;
  // Tổng mâm ngày đó nếu nhận cả đơn này
  const dayMam = ((await mamByDay(o.eventDate, o.eventDate)).get(dayStr(o.eventDate)) ?? 0) + (ACTIVE_STATUSES.includes(o.status) ? 0 : o.mamCount);

  return (
    <div className="max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <Link href="/admin/don" className="text-sm text-slate-500">← Đơn hàng</Link>
        <h1 className="text-2xl font-bold">{o.customerName} · {o.eventTime ? `${o.eventTime} ` : ""}{fmtDate(o.eventDate)}</h1>
        <StatusBadge s={o.status} />
        {o.template && <span className="text-sm text-slate-500">({o.template.name})</span>}
      </div>
      <div className="flex flex-wrap gap-2">
        <a href={`tel:${o.phone}`} className={buttonVariants({ className: "h-11" })}>Gọi {o.phone}</a>
        <Link href={`/bao-gia/${o.id}`} target="_blank" className={buttonVariants({ variant: "outline", className: "h-11" })}>Phiếu báo giá</Link>
        <Link href={`/admin/phieu-bep?don=${o.id}`} className={buttonVariants({ variant: "outline", className: "h-11" })}>Phiếu giao</Link>
      </div>
      {loi && <p className="rounded-lg bg-brand-50 p-3 text-sm text-brand-700">{loi}</p>}
      {o.status !== "HUY" && dayMam > site.maxMamPerDay && (
        <p className="rounded-lg bg-brand-50 p-3 text-sm text-brand-800">Ngày này có {dayMam} mâm tính cả đơn này, quá mức {site.maxMamPerDay} mâm.</p>
      )}

      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {[
          [o.status === "HUY" ? "Tiền giữ lại (đơn hủy)" : "Doanh thu", o.status === "HUY" || ACTIVE_STATUSES.includes(o.status) ? revenue : total, "text-brand-700"],
          [pr?.real ? "Nguyên liệu (theo phiếu chợ)" : o.lockedCost != null ? "Nguyên liệu (định mức đã chốt)" : "Nguyên liệu (ước tính)", pr ? pr.ingredient : o.status === "HUY" ? cost : estCost, "text-amber-600"],
          ["Phụ kiện, đồ thêm", pr?.accessory ?? 0, "text-amber-600"],
          ["Công thợ + chi phí khác", pr ? pr.labor + pr.other : other, "text-slate-600"],
          [pr ? "Lãi" : "Lãi dự kiến", pr?.profit ?? draftProfit, (pr?.profit ?? draftProfit) >= 0 ? "text-green-700" : "text-brand-700"],
          ["Đã thu / còn phải thu", o.status === "HUY" ? received : debt, "text-brand-700"],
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
          Tiền hàng định mức chốt lúc {o.lockedAt ? fmtDate(o.lockedAt) : "?"}: {vnd(o.lockedCost)}. Theo giá hiện tại: {vnd(estCost)}.{pr?.real && " Lãi đang tính theo phiếu chợ thật."}
          <Button size="sm" variant="outline">Chốt lại theo giá hiện tại</Button>
        </form>
      )}

      <Card className="space-y-3 p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="font-semibold">Thu tiền khách</div>
          <div className="text-sm">Tổng đơn {vnd(total)}{o.chargeTotal !== 0 && <span className="text-slate-500"> ({o.mamCount} mâm × {vnd(o.pricePerMam)} {o.chargeTotal > 0 ? "+" : "−"} {vnd(Math.abs(o.chargeTotal))})</span>} · đã thu <b>{vnd(received)}</b>{o.status !== "HUY" && debt > 0 && <> · còn <b className="text-brand-700">{vnd(debt)}</b></>}</div>
        </div>
        {o.payments.length > 0 && (
          <Table>
            <thead><tr><Th>Ngày</Th><Th>Loại</Th><Th>Hình thức</Th><Th className="text-right">Số tiền</Th><Th>Ghi chú</Th><Th /></tr></thead>
            <tbody>
              {o.payments.map((p) => (
                <tr key={p.id}>
                  <Td className="whitespace-nowrap">{fmtDate(p.date)}</Td>
                  <Td>{PAY_KIND[p.kind]}</Td>
                  <Td>{PAY_METHOD[p.method]}</Td>
                  <Td className={`whitespace-nowrap text-right font-medium ${p.kind === "HOAN" ? "text-brand-700" : ""}`}>{p.kind === "HOAN" ? "−" : ""}{vnd(p.amount)}</Td>
                  <Td className="text-slate-600">{[p.note, p.createdBy && `(${p.createdBy})`].filter(Boolean).join(" ")}</Td>
                  <Td className="w-14"><form action={deleteCustomerPayment}><input type="hidden" name="id" value={p.id} /><ConfirmButton message="Xóa lần thu này?" size="sm" variant="ghost" className="text-brand-600">Xóa</ConfirmButton></form></Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
        <form key={o.payments.length} action={addCustomerPayment} className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:items-end xl:grid-cols-[150px_150px_150px_160px_1fr_auto]">
          <input type="hidden" name="orderId" value={o.id} />
          <div><Label htmlFor="pdate">Ngày</Label><Input id="pdate" type="date" name="date" defaultValue={todayStr()} required /></div>
          <div>
            <Label htmlFor="pkind">Loại</Label>
            <Select id="pkind" name="kind" defaultValue={o.deposit === 0 ? "COC" : "THANH_TOAN"}>{Object.entries(PAY_KIND).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
          </div>
          <div>
            <Label htmlFor="pmethod">Hình thức</Label>
            <Select id="pmethod" name="method">{Object.entries(PAY_METHOD).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
          </div>
          <div><Label htmlFor="pamount">Số tiền</Label><MoneyInput id="pamount" name="amount" placeholder={debt > 0 && o.status !== "HUY" ? String(debt) : ""} required /></div>
          <div><Label htmlFor="pnote">Ghi chú</Label><Input id="pnote" name="note" /></div>
          <Button>Ghi thu</Button>
        </form>
        {o.status === "HUY" && <p className="text-sm text-slate-600">Đơn đã hủy: tiền khách đã trả mà không hoàn lại được tính là doanh thu. Nếu trả lại khách, ghi một lần &quot;Hoàn trả khách&quot;.</p>}
        <p className="text-xs text-slate-500">Ghi tiền cọc cho đơn mới hoặc đơn báo giá sẽ tự chuyển đơn sang &quot;Đã cọc&quot; và chốt giá vốn.</p>
      </Card>

      <Card className="p-4">
        <div className="mb-3 font-semibold">Thông tin đơn</div>
        <form action={updateOrder} className="grid gap-3 sm:grid-cols-3">
          <input type="hidden" name="id" value={o.id} />
          <div><Label>Tên khách</Label><Input name="customerName" defaultValue={o.customerName} required /></div>
          <div><Label>SĐT</Label><Input name="phone" defaultValue={o.phone} required /></div>
          <div className="grid grid-cols-[1fr_110px] gap-2"><div><Label>Ngày tổ chức</Label><Input type="date" name="eventDate" defaultValue={dayStr(o.eventDate)} required /></div><div><Label>Giờ ăn</Label><Input type="time" name="eventTime" defaultValue={o.eventTime ?? ""} /></div></div>
          <div className="sm:col-span-2"><Label>Địa điểm</Label><Input name="location" defaultValue={o.location} required /></div>
          <div>
            <Label>Trạng thái</Label>
            <Select key={o.status} name="status" defaultValue={o.status}>
              {Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </Select>
          </div>
          <div><Label>Số mâm</Label><Input type="number" name="mamCount" min={1} defaultValue={o.mamCount} /></div>
          <div><Label>Giá bán / mâm</Label><MoneyInput name="pricePerMam" defaultValue={o.pricePerMam} /></div>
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
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="font-semibold">Phụ thu / giảm giá <span className="text-sm font-normal text-slate-500">(tính vào tiền khách trả)</span></div>
          <div className="text-sm">{o.mamCount} mâm × {vnd(o.pricePerMam)} = {vnd(o.mamCount * o.pricePerMam)}{o.charges.length > 0 && <> · tổng đơn <b>{vnd(total)}</b></>}</div>
        </div>
        {o.charges.map((c) => (
          <div key={c.id} className="flex flex-wrap items-center gap-2">
            <form action={updateOrderCharge} className="flex flex-1 flex-wrap items-center gap-2">
              <input type="hidden" name="id" value={c.id} />
              <Select name="kind" defaultValue={c.amount < 0 ? "GIAM" : "THU"} aria-label="Loại" className="w-32"><option value="THU">Phụ thu</option><option value="GIAM">Giảm giá</option></Select>
              <Input name="name" defaultValue={c.name} required aria-label="Nội dung" className="max-w-sm flex-1" />
              <MoneyInput name="amount" defaultValue={Math.abs(c.amount)} required aria-label="Số tiền" className="w-40" />
              <Button size="sm" variant="outline">Lưu</Button>
            </form>
            <form action={deleteOrderCharge}><input type="hidden" name="id" value={c.id} /><ConfirmButton message="Xóa dòng này?" size="sm" variant="ghost" className="text-brand-600">Xóa</ConfirmButton></form>
          </div>
        ))}
        <form key={o.charges.length} action={addOrderCharge} className="flex flex-wrap gap-2 border-t pt-3">
          <input type="hidden" name="orderId" value={o.id} />
          <Select name="kind" aria-label="Loại" className="w-32"><option value="THU">Phụ thu</option><option value="GIAM">Giảm giá</option></Select>
          <Input name="name" placeholder="Thuê bàn ghế, rạp, món thêm, giảm khách quen..." required className="max-w-sm flex-1" list="charge-names" />
          <datalist id="charge-names"><option value="Thuê bàn ghế, bát đĩa" /><option value="Thuê rạp" /><option value="Món thêm" /><option value="Giảm giá khách quen" /></datalist>
          <MoneyInput name="amount" placeholder="Số tiền" required className="w-40" />
          <Button variant="outline">Thêm</Button>
        </form>
        <p className="text-xs text-slate-500">Khoản mình phải trả (thuê đồ, vận chuyển...) ghi ở &quot;Chi phí phát sinh&quot;. Phụ thu/giảm giá không đổi tiền hàng đã chốt.</p>
      </Card>

      <Card className="space-y-3 p-4">
        <div className="font-semibold">Chi phí phát sinh</div>
        <Table>
          <thead><tr><Th>Khoản</Th><Th className="text-right">Số tiền</Th><Th></Th></tr></thead>
          <tbody>
            {o.expenses.length > 0 && <tr><Td colSpan={3} className="text-right text-sm text-slate-600">Tổng <b>{vnd(o.expenses.reduce((t, e) => t + e.amount, 0))}</b></Td></tr>}
            {o.expenses.map((e) => (
              <tr key={e.id}>
                <Td colSpan={2}>
                  <form action={updateOrderExpense} className="flex flex-wrap items-center gap-2">
                    <input type="hidden" name="id" value={e.id} />
                    <Input name="name" defaultValue={e.name} required aria-label="Khoản" className="max-w-sm flex-1" />
                    <MoneyInput name="amount" defaultValue={e.amount} required aria-label="Số tiền" className="ml-auto w-40" />
                    <Button size="sm" variant="outline">Lưu</Button>
                  </form>
                </Td>
                <Td className="w-16">
                  <form action={deleteExpense}><input type="hidden" name="id" value={e.id} /><ConfirmButton message="Xóa khoản chi này?" size="sm" variant="ghost" className="text-brand-600">Xóa</ConfirmButton></form>
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
        <form action={addExpense} className="flex flex-wrap gap-2">
          <input type="hidden" name="orderId" value={o.id} />
          <Input name="name" placeholder="Nhân công, thuê bàn ghế, vận chuyển..." required className="max-w-sm" list="expense-names" />
          <datalist id="expense-names"><option value="Thuê bàn ghế, bát đĩa" /><option value="Vận chuyển" /><option value="Gas, than" /></datalist>
          <MoneyInput name="amount" placeholder="Số tiền" required className="w-40" />
          <Button variant="outline">Thêm</Button>
        </form>
      </Card>

      <Card className="space-y-3 p-4">
        <div className="flex justify-between font-semibold"><span>Công thợ cho cỗ này</span><span>{vnd(o.shifts.reduce((s, x) => s + x.amount, 0))}</span></div>
        {o.shifts.length > 0 && (
          <ul className="divide-y text-sm">
            {o.shifts.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-2 py-2">
                <Link href={`/admin/nhan-cong/${s.workerId}`} className="text-leaf-700 underline">{s.worker.name}</Link>
                <span className="ml-auto">{vnd(s.amount)}</span>
                <form action={deleteShift}><input type="hidden" name="id" value={s.id} /><ConfirmButton message="Xóa công này?" size="sm" variant="ghost" className="text-brand-600">Xóa</ConfirmButton></form>
              </li>
            ))}
          </ul>
        )}
        <ShiftForm workers={workers} orderId={o.id} resetKey={o.shifts.length} />
      </Card>

      <form action={deleteOrder}>
        <input type="hidden" name="id" value={o.id} />
        <ConfirmButton message="Xóa hẳn đơn này? Không lấy lại được." variant="ghost" className="text-brand-600">Xóa đơn</ConfirmButton>
      </form>
    </div>
  );
}
