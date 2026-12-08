import Link from "next/link";
import { datePresets, cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { GetForm } from "@/components/get-form";

/** Chọn khoảng ngày: nút nhanh + từ ngày/đến ngày tùy ý. `extra` là các tham số giữ lại trên link. */
export function RangeFilter({ tu, den, extra = {}, children }: { tu: string; den: string; extra?: Record<string, string>; children?: React.ReactNode }) {
  const q = (t: string, d: string) => "?" + new URLSearchParams({ ...extra, tu: t, den: d }).toString();
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {datePresets().map((p) => (
          <Link key={p.label} href={q(p.tu, p.den)} className={cn("rounded-full border px-3 py-1.5 text-sm", p.tu === tu && p.den === den && "border-leaf-700 bg-leaf-700 text-white")}>{p.label}</Link>
        ))}
        <Link href={q("", "")} className={cn("rounded-full border px-3 py-1.5 text-sm", !tu && !den && "border-leaf-700 bg-leaf-700 text-white")}>Tất cả</Link>
      </div>
      <GetForm className="flex flex-wrap items-end gap-2">
        {Object.entries(extra).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
        <div><Label htmlFor="tu">Từ ngày</Label><Input id="tu" type="date" name="tu" defaultValue={tu} /></div>
        <div><Label htmlFor="den">Đến ngày</Label><Input id="den" type="date" name="den" defaultValue={den} /></div>
        {children}
        <Button variant="outline">Xem</Button>
      </GetForm>
    </div>
  );
}
