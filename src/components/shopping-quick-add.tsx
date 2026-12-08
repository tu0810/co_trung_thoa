"use client";
import { useId, useRef, useState, useTransition } from "react";
import { Plus, X } from "lucide-react";
import { addExtras, deleteExtra } from "@/app/actions/shopping";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { MoneyInput } from "@/components/ui/money-input";
import { num, vnd } from "@/lib/utils";

type Ing = { name: string; unit: string; price: number };
type Extra = { id: string; name: string; unit: string; quantity: number; price: number };

/**
 * Thêm nhanh đồ đi chợ ngoài định mức món: gõ tên (gợi ý từ nguyên liệu có sẵn), số lượng, Enter là thêm.
 * Tên chưa có trong danh mục vẫn thêm được (mua tự do), không cần tạo nguyên liệu trước.
 */
export function ShoppingQuickAdd({ date, ingredients, extras }: { date: string; ingredients: Ing[]; extras: Extra[] }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const listId = useId();
  const nameRef = useRef<HTMLInputElement>(null);
  const [bulkMode, setBulkMode] = useState(false);
  const [name, setName] = useState("");
  const [qty, setQty] = useState("");
  const [unit, setUnit] = useState("");
  const [price, setPrice] = useState<number | null>(null);
  const [bulk, setBulk] = useState("");
  const byName = new Map(ingredients.map((i) => [i.name.toLowerCase(), i]));
  const ing = byName.get(name.trim().toLowerCase());

  // Gửi rồi xóa ô ngay, đưa con trỏ về ô tên để gõ món tiếp
  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    start(async () => {
      const r = await addExtras({}, fd);
      setError(r.error ?? "");
      if (r.error) return;
      setName(""); setQty(""); setUnit(""); setPrice(null); setBulk("");
      nameRef.current?.focus();
    });
  };

  return (
    <Card className="space-y-3 p-4 print:hidden">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="font-semibold">Thêm đồ ngoài danh sách <span className="font-normal text-slate-500">(đồ lẻ, vật dụng, phát sinh)</span></div>
        <button type="button" className="cursor-pointer text-sm text-leaf-700 underline" onClick={() => setBulkMode(!bulkMode)}>
          {bulkMode ? "Nhập từng món" : "Dán nhiều dòng"}
        </button>
      </div>
      <form onSubmit={submit} className="space-y-2">
        <input type="hidden" name="date" value={date} />
        <datalist id={listId}>{ingredients.map((i) => <option key={i.name} value={i.name}>{i.unit}</option>)}</datalist>
        {bulkMode ? (
          <>
            <Textarea name="bulk" value={bulk} onChange={(e) => setBulk(e.target.value)} rows={5} placeholder={"Mỗi dòng 1 món: tên  số lượng  đơn vị  giá (không bắt buộc)\nĐá viên 5 bao 20k\nTúi nilon 1 kg\nGiấy ăn 3 gói"} aria-label="Danh sách đồ thêm, mỗi dòng 1 món" />
            <Button size="sm" disabled={pending || !bulk.trim()}><Plus size={16} /> Thêm tất cả</Button>
          </>
        ) : (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-[minmax(0,2fr)_90px_100px_130px_auto]">
            <Input
              ref={nameRef}
              name="name"
              list={listId}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                const i = byName.get(e.target.value.trim().toLowerCase());
                if (i) setUnit(i.unit);
              }}
              placeholder="Tên đồ cần mua"
              aria-label="Tên đồ cần mua"
              autoComplete="off"
              required
              className="col-span-2 sm:col-span-1"
            />
            <Input name="qty" value={qty} onChange={(e) => setQty(e.target.value)} inputMode="decimal" placeholder="SL (1)" aria-label="Số lượng" className="text-right" />
            <Input name="unit" value={ing ? ing.unit : unit} onChange={(e) => setUnit(e.target.value)} readOnly={!!ing} placeholder="Đơn vị" aria-label="Đơn vị" className={ing ? "bg-slate-50" : ""} />
            <MoneyInput name="price" value={price} onValue={setPrice} placeholder={ing?.price ? `≈ ${num(ing.price)}` : "Giá ước tính"} aria-label="Đơn giá ước tính" />
            <Button disabled={pending} className="col-span-2 sm:col-span-1"><Plus size={16} /> Thêm</Button>
          </div>
        )}
        {error && <p role="alert" className="text-sm text-brand-700">{error}</p>}
        {!bulkMode && <p className="text-xs text-slate-500">Gõ tên rồi Enter là thêm. Tên có sẵn thì tự lấy đơn vị và giá gần nhất; tên mới vẫn thêm được, không cần tạo nguyên liệu trước.</p>}
      </form>

      {extras.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {extras.map((e) => (
            <li key={e.id} className="flex items-center gap-1 rounded-full border bg-amber-50 py-0.5 pl-3 pr-1 text-sm">
              <span>{e.name} · {num(e.quantity)} {e.unit}{e.price ? ` · ${vnd(e.price)}` : ""}</span>
              <form action={deleteExtra}>
                <input type="hidden" name="id" value={e.id} />
                <Button variant="ghost" size="icon" className="h-6 w-6 rounded-full" aria-label={`Bỏ ${e.name}`}><X size={14} /></Button>
              </form>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
