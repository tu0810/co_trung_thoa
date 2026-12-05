"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { vnd } from "@/lib/utils";

type Ing = { id: string; name: string; unit: string; price: number };
type Row = { ingId: string; qty: number };

/** Bảng định mức nguyên liệu cho 1 mâm, tính luôn tiền hàng ước tính */
export function RecipeEditor({ ingredients, initial }: { ingredients: Ing[]; initial: Row[] }) {
  const [rows, setRows] = useState<Row[]>(initial.length ? initial : [{ ingId: "", qty: 0 }]);
  const byId = new Map(ingredients.map((i) => [i.id, i]));
  const set = (i: number, r: Partial<Row>) => setRows(rows.map((x, j) => (j === i ? { ...x, ...r } : x)));
  const total = rows.reduce((s, r) => s + r.qty * (byId.get(r.ingId)?.price ?? 0), 0);

  return (
    <div className="space-y-2">
      {rows.map((r, i) => {
        const ing = byId.get(r.ingId);
        return (
          <div key={i} className="flex items-center gap-2">
            <Select name="ingId" value={r.ingId} onChange={(e) => set(i, { ingId: e.target.value })} className="flex-1">
              <option value="">— chọn nguyên liệu —</option>
              {ingredients.map((x) => <option key={x.id} value={x.id}>{x.name} ({x.unit})</option>)}
            </Select>
            <Input name="qty" type="number" step="any" min={0} value={r.qty || ""} onChange={(e) => set(i, { qty: Number(e.target.value) })} className="w-28" placeholder="SL" />
            <span className="w-12 text-sm text-slate-500">{ing?.unit}</span>
            <span className="w-28 text-right text-sm">{ing ? vnd(r.qty * ing.price) : ""}</span>
            <Button type="button" variant="ghost" size="icon" onClick={() => setRows(rows.filter((_, j) => j !== i))}>✕</Button>
          </div>
        );
      })}
      <div className="flex items-center justify-between">
        <Button type="button" variant="outline" size="sm" onClick={() => setRows([...rows, { ingId: "", qty: 0 }])}>+ Thêm nguyên liệu</Button>
        <span className="text-sm">Tiền hàng ước tính / mâm: <b className="text-amber-700">{vnd(total)}</b></span>
      </div>
    </div>
  );
}
