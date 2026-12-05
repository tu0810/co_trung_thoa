import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { costCalculator } from "@/lib/cost";
import { saveTemplate, deleteTemplate } from "@/app/actions/admin";
import { Card } from "@/components/ui/card";
import { MoneyInput } from "@/components/ui/money-input";
import { Input, Label, Textarea } from "@/components/ui/input";
import { ConfirmButton } from "@/components/confirm-button";
import { Button } from "@/components/ui/button";
import { DishImage } from "@/components/ui/dish-image";
import { DishPicker } from "@/components/dish-picker";

export default async function TemplateEdit({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const isNew = id === "moi";
  const t = isNew ? null : await prisma.mamTemplate.findUnique({ where: { id }, include: { dishes: true } });
  if (!isNew && !t) notFound();
  const [dishes, calc] = await Promise.all([prisma.dish.findMany({ orderBy: [{ category: "asc" }, { name: "asc" }] }), costCalculator()]);

  return (
    <div className="max-w-3xl space-y-4">
      <h1 className="text-2xl font-bold">{isNew ? "Thêm mâm mẫu" : `Sửa mâm: ${t!.name}`}</h1>
      <form action={saveTemplate} className="space-y-4">
        <input type="hidden" name="id" value={t?.id ?? ""} />
        <Card className="grid gap-4 p-4 sm:grid-cols-2">
          <div><Label>Tên mâm *</Label><Input name="name" defaultValue={t?.name} required /></div>
          <div><Label>Giá bán / mâm *</Label><MoneyInput name="pricePerMam" defaultValue={t?.pricePerMam} required /></div>
          <div>
            <Label>Ảnh</Label>
            <div className="flex items-center gap-2">
              <DishImage src={t?.image} alt={t?.name ?? "?"} className="h-10 w-10 rounded text-sm" />
              <Input name="image" type="file" accept="image/*" />
            </div>
          </div>
          <label className="flex items-center gap-2 pt-6 text-sm">
            <input type="checkbox" name="active" defaultChecked={t?.active ?? true} /> Hiển thị cho khách
          </label>
          <div className="sm:col-span-2"><Label>Mô tả</Label><Textarea name="description" defaultValue={t?.description ?? ""} /></div>
        </Card>
        <Card className="space-y-2 p-4">
          <div className="font-semibold">Các món trong mâm</div>
          <DishPicker
            dishes={dishes.map((d) => ({ id: d.id, name: d.name, category: d.category, cost: calc.perDish.get(d.id) ?? 0 }))}
            initial={t?.dishes.map((d) => d.dishId) ?? []}
          />
        </Card>
        <Button size="lg">Lưu mâm</Button>
      </form>
      {t && (
        <form action={deleteTemplate}>
          <input type="hidden" name="id" value={t.id} />
          <ConfirmButton message="Xóa hẳn mâm này?" variant="ghost" className="text-brand-600">Xóa mâm này</ConfirmButton>
        </form>
      )}
    </div>
  );
}
