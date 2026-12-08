"use client";
import { useActionState, useEffect, useId, useRef, useState } from "react";
import { Plus, X } from "lucide-react";
import { savePurchase } from "@/app/actions/purchases";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { MoneyInput } from "@/components/ui/money-input";
import { cn, vnd } from "@/lib/utils";

type Ing = { id: string; name: string; unit: string; price: number };
export type Line = { ingId: string; name: string; unit: string; qty: string; price: number | null; amount: number | null };
type Props = {
  ingredients: Ing[];
  suppliers: { id: string; name: string }[];
  orders: { id: string; date: string; label: string }[];
  initial: { id?: string; date: string; forDate: string; orderId: string; supplierId: string; note: string; paidNow: number; lines: Line[] };
};

const num = (s: string) => Number(s.trim().replace(",", ".")) || 0;
const empty = (): Line => ({ ingId: "", name: "", unit: "", qty: "", price: null, amount: null });

export function PurchaseForm({ ingredients, suppliers, orders, initial }: Props) {
  const [state, action, pending] = useActionState(savePurchase, {});
  const listId = useId();
  const [date, setDate] = useState(initial.date);
  const [forDate, setForDate] = useState(initial.forDate);
  const [orderId, setOrderId] = useState(initial.orderId);
  const dayOrders = orders.filter((o) => o.date === forDate);
  const [supplierId, setSupplierId] = useState(initial.supplierId);
  const [newSupplier, setNewSupplier] = useState("");
  const [note, setNote] = useState(initial.note);
  const [lines, setLines] = useState<Line[]>(initial.lines.length ? initial.lines : [empty(), empty(), empty()]);
  const [paidNow, setPaidNow] = useState<number | null>(initial.paidNow || null);
  const byName = new Map(ingredients.map((i) => [i.name.toLowerCase(), i]));
  const listRef = useRef<HTMLUListElement>(null);
  const focusRow = useRef<number | null>(null);

  // Enter trong 1 dòng: nhảy sang ô tên dòng dưới (hết dòng thì thêm dòng mới), không gửi form
  const onKeyDown = (e: React.KeyboardEvent<HTMLUListElement>) => {
    if (e.key !== "Enter" || !(e.target instanceof HTMLInputElement)) return;
    e.preventDefault();
    const row = Number(e.target.closest("li")?.dataset.row ?? -1);
    focusRow.current = row + 1;
    if (row + 1 >= lines.length) setLines((ls) => [...ls, empty()]);
    else listRef.current?.querySelector<HTMLInputElement>(`li[data-row="${row + 1}"] input[list]`)?.focus();
  };
  useEffect(() => {
    if (focusRow.current == null) return;
    listRef.current?.querySelector<HTMLInputElement>(`li[data-row="${focusRow.current}"] input[list]`)?.focus();
    focusRow.current = null;
  }, [lines.length]);

  const set = (i: number, f: (l: Line) => Line) => setLines((ls) => ls.map((l, j) => (j === i ? f(l) : l)));
  const setName = (i: number, name: string) => {
    // Gõ vào dòng cuối thì tự thêm 1 dòng trống bên dưới
    if (i === lines.length - 1 && name.trim()) setLines((ls) => [...ls, empty()]);
    set(i, (l) => {
      const ing = byName.get(name.trim().toLowerCase());
      if (!ing) return { ...l, name, ingId: "", unit: l.ingId ? "" : l.unit };
      // Chọn nguyên liệu có sẵn: gợi ý giá gần nhất
      const price = l.price ?? (ing.price || null);
      return { ...l, name: ing.name, ingId: ing.id, unit: ing.unit, price, amount: price != null && num(l.qty) ? Math.round(num(l.qty) * price) : l.amount };
    });
  };
  const setQty = (i: number, qty: string) => set(i, (l) => ({ ...l, qty, amount: l.price != null ? Math.round(num(qty) * l.price) : l.amount }));
  const setPrice = (i: number, price: number | null) => set(i, (l) => ({ ...l, price, amount: price != null ? Math.round(num(l.qty) * price) : null }));
  // Chợ hay báo tổng tiền: gõ thành tiền thì tự chia ra đơn giá
  const setAmount = (i: number, amount: number | null) => set(i, (l) => ({ ...l, amount, price: amount != null && num(l.qty) > 0 ? Math.round(amount / num(l.qty)) : l.price }));

  const total = lines.reduce((s, l) => s + (l.name ? l.amount ?? 0 : 0), 0);
  const retail = supplierId === "";
  const paid = retail ? total : paidNow ?? 0;

  return (
    <form action={action} className="space-y-5">
      {initial.id && <input type="hidden" name="id" value={initial.id} />}
      <datalist id={listId}>{ingredients.map((i) => <option key={i.id} value={i.name}>{i.unit}</option>)}</datalist>

      <Card className="grid gap-4 p-4 sm:grid-cols-3">
        <div><Label htmlFor="date">Ngày mua</Label><Input id="date" type="date" name="date" value={date} onChange={(e) => setDate(e.target.value)} required /></div>
        <div>
          <Label htmlFor="forDate">Mua cho cỗ ngày</Label>
          <Input id="forDate" type="date" name="forDate" value={forDate} onChange={(e) => { setForDate(e.target.value); setOrderId(""); }} required />
        </div>
        <div>
          <Label htmlFor="orderId">Tính cho đám</Label>
          <Select id="orderId" name="orderId" value={orderId} onChange={(e) => setOrderId(e.target.value)}>
            <option value="">{dayOrders.length > 1 ? `Chia cho ${dayOrders.length} đám trong ngày` : dayOrders.length ? "Đám trong ngày" : "Không gắn đám (hàng chung, đồ khô)"}</option>
            {dayOrders.map((o) => <option key={o.id} value={o.id}>Riêng: {o.label}</option>)}
          </Select>
        </div>
        <div>
          <Label htmlFor="supplierId">Nhập của</Label>
          <Select id="supplierId" name="supplierId" value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
            <option value="">Mua lẻ, trả ngay</option>
            {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            <option value="new">+ Nhà cung cấp mới</option>
          </Select>
        </div>
        {supplierId === "new" && <div><Label htmlFor="newSupplier">Tên nhà cung cấp mới</Label><Input id="newSupplier" name="newSupplier" value={newSupplier} onChange={(e) => setNewSupplier(e.target.value)} required placeholder="Ví dụ: Cô Lan bán thịt" /></div>}
      </Card>

      <Card className="p-4">
        <div className="mb-3 font-semibold">Hàng nhập</div>
        <div className="hidden grid-cols-[minmax(0,2fr)_90px_110px_140px_150px_36px] gap-2 px-1 pb-1 text-sm text-slate-600 md:grid">
          <span>Nguyên liệu</span><span>Đơn vị</span><span>Số lượng</span><span>Đơn giá</span><span>Thành tiền</span><span />
        </div>
        <ul ref={listRef} onKeyDown={onKeyDown} className="space-y-3 md:space-y-2">
          {lines.map((l, i) => {
            const isNew = l.name.trim() !== "" && !l.ingId;
            return (
              <li key={i} data-row={i} className="grid grid-cols-2 gap-2 rounded-lg border p-3 md:grid-cols-[minmax(0,2fr)_90px_110px_140px_150px_36px] md:items-center md:border-0 md:p-1">
                <input type="hidden" name="lineIng" value={l.ingId} />
                <input type="hidden" name="lineName" value={l.name.trim()} />
                <input type="hidden" name="lineUnit" value={l.unit} />
                <input type="hidden" name="lineQty" value={l.qty} />
                <input type="hidden" name="lineAmount" value={l.amount ?? ""} />
                <Input list={listId} value={l.name} onChange={(e) => setName(i, e.target.value)} placeholder="Gõ để tìm hoặc thêm mới" aria-label={`Nguyên liệu dòng ${i + 1}`} className="col-span-2 md:col-span-1" />
                {isNew ? (
                  <Input value={l.unit} onChange={(e) => set(i, (x) => ({ ...x, unit: e.target.value }))} placeholder="Đơn vị" aria-label={`Đơn vị nguyên liệu mới dòng ${i + 1}`} className="border-brass-500" required />
                ) : (
                  <span className="flex h-9 items-center px-1 text-sm text-slate-600">{l.unit || "—"}</span>
                )}
                <Input value={l.qty} onChange={(e) => setQty(i, e.target.value)} inputMode="decimal" placeholder="SL" aria-label={`Số lượng dòng ${i + 1}`} className="text-right" />
                <MoneyInput value={l.price} onValue={(n) => setPrice(i, n)} placeholder="Đơn giá" aria-label={`Đơn giá dòng ${i + 1}`} />
                <MoneyInput value={l.amount} onValue={(n) => setAmount(i, n)} placeholder="Thành tiền" aria-label={`Thành tiền dòng ${i + 1}`} />
                <Button type="button" variant="ghost" size="icon" aria-label={`Xóa dòng ${i + 1}`} onClick={() => setLines(lines.filter((_, j) => j !== i))} className="justify-self-end"><X size={16} /></Button>
                {isNew && <p className="col-span-2 text-xs text-brass-700 md:col-span-6">Nguyên liệu mới, lưu phiếu sẽ thêm vào danh mục.</p>}
              </li>
            );
          })}
        </ul>
        <Button type="button" variant="outline" size="sm" className="mt-3" onClick={() => setLines([...lines, empty()])}><Plus size={16} /> Thêm dòng</Button>
      </Card>

      <Card className="grid gap-4 p-4 sm:grid-cols-[1fr_280px]">
        <div><Label htmlFor="note">Ghi chú</Label><Textarea id="note" name="note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ví dụ: hàng cho cỗ nhà ông An" /></div>
        <dl className="space-y-2 text-sm">
          <div className="flex justify-between"><dt>Tổng phiếu</dt><dd className="text-lg font-bold">{vnd(total)}</dd></div>
          {retail ? (
            <p className="text-slate-600">Mua lẻ: tính là đã trả đủ, không ghi nợ.</p>
          ) : (
            <>
              <div>
                <dt className="mb-1 flex items-center justify-between">
                  <label htmlFor="paidNow">Trả ngay</label>
                  <button type="button" className="cursor-pointer text-leaf-700 underline" onClick={() => setPaidNow(total)}>Trả đủ</button>
                </dt>
                <dd><MoneyInput id="paidNow" name="paidNow" value={paidNow} onValue={setPaidNow} placeholder="0" /></dd>
              </div>
              <div className="flex justify-between"><dt>Ghi nợ thêm</dt><dd className={cn("font-semibold", total - paid > 0 && "text-brand-700")}>{vnd(total - paid)}</dd></div>
            </>
          )}
        </dl>
      </Card>

      {state.error && <p role="alert" className="rounded-md bg-brand-50 p-3 text-sm text-brand-800">{state.error}</p>}
      <Button size="lg" disabled={pending}>{pending ? "Đang lưu..." : "Lưu phiếu nhập"}</Button>
    </form>
  );
}
