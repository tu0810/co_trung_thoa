"use client";
import { useState } from "react";
import { cn, vnd } from "@/lib/utils";

type D = { id: string; name: string; category: string | null; cost: number };

/** Chọn món (checkbox name="dishIds"), hiện tiền hàng ước tính / mâm */
export function DishPicker({ dishes, initial }: { dishes: D[]; initial: string[] }) {
  const [picked, setPicked] = useState(initial);
  const cost = dishes.filter((d) => picked.includes(d.id)).reduce((s, d) => s + d.cost, 0);
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  return (
    <div className="space-y-3">
      <div className="grid gap-2 sm:grid-cols-2">
        {dishes.map((d) => (
          <label key={d.id} className={cn("flex cursor-pointer items-center gap-2 rounded border p-2 text-sm", picked.includes(d.id) && "border-brand-600 bg-brand-50")}>
            <input type="checkbox" name="dishIds" value={d.id} checked={picked.includes(d.id)} onChange={() => toggle(d.id)} />
            <span className="flex-1">{d.name} <span className="text-xs text-slate-400">{d.category}</span></span>
            <span className="text-xs text-amber-700">{vnd(d.cost)}</span>
          </label>
        ))}
      </div>
      <div className="text-sm">
        {picked.length} món · Tiền hàng / mâm: <b className="text-amber-700">{vnd(cost)}</b>
      </div>
    </div>
  );
}
