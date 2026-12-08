import { prisma } from "@/lib/prisma";
import { Card } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { DishImage } from "@/components/ui/dish-image";
import { vnd } from "@/lib/utils";
import { GetForm } from "@/components/get-form";

export const metadata = { title: "Thực đơn món cỗ", description: "Danh sách món cỗ và giá tham khảo một mâm." };

export default async function DishesPage({ searchParams }: { searchParams: Promise<{ q?: string; nhom?: string }> }) {
  const { q = "", nhom = "" } = await searchParams;
  const all = await prisma.dish.findMany({ orderBy: [{ category: "asc" }, { name: "asc" }] });
  const categories = [...new Set(all.map((d) => d.category).filter(Boolean))] as string[];
  const key = q.trim().toLowerCase();
  // Lọc trong JS để tìm không phân biệt hoa thường với tiếng Việt (SQLite không hỗ trợ tốt)
  const dishes = all.filter((d) => (!key || d.name.toLowerCase().includes(key)) && (!nhom || d.category === nhom));

  return (
    <div className="mx-auto max-w-6xl px-4 pt-10 space-y-6">
      <h1 className="font-display text-4xl font-bold">Danh sách món</h1>
      <GetForm className="flex flex-wrap gap-2">
        <Input name="q" defaultValue={q} placeholder="Tìm món..." className="max-w-xs" />
        <Select name="nhom" defaultValue={nhom} className="max-w-48">
          <option value="">Tất cả nhóm</option>
          {categories.map((c) => <option key={c}>{c}</option>)}
        </Select>
        <Button>Lọc</Button>
      </GetForm>
      {dishes.length === 0 && <p className="text-slate-500">Không tìm thấy món nào.</p>}
      <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
        {dishes.map((d) => (
          <Card key={d.id} className="overflow-hidden">
            <DishImage src={d.image} alt={d.name} className="h-44 w-full" />
            <div className="p-3">
              <div className="text-xs text-slate-500">{d.category}</div>
              <div className="font-semibold">{d.name}</div>
              <p className="line-clamp-2 text-sm text-slate-500">{d.description}</p>
              <div className="mt-1 font-bold text-brand-700">{vnd(d.price)} / mâm</div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
