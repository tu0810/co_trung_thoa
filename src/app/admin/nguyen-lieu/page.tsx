import { prisma } from "@/lib/prisma";
import { saveIngredient, deleteIngredient } from "@/app/actions/admin";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Table, Td, Th } from "@/components/ui/table";

export default async function IngredientsPage({ searchParams }: { searchParams: Promise<{ loi?: string }> }) {
  const { loi } = await searchParams;
  const list = await prisma.ingredient.findMany({ orderBy: { name: "asc" }, include: { _count: { select: { dishes: true } } } });
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Nguyên liệu</h1>
      {loi && <p className="rounded bg-brand-50 p-2 text-sm text-brand-700">{loi}</p>}
      <form action={saveIngredient} className="flex flex-wrap gap-2">
        <Input name="name" placeholder="Tên nguyên liệu" required className="max-w-xs" />
        <Input name="unit" placeholder="Đơn vị (kg, con, bó...)" required className="max-w-48" />
        <Button>Thêm</Button>
      </form>
      <Table>
        <thead><tr><Th>Tên</Th><Th>Đơn vị</Th><Th>Dùng trong</Th><Th></Th></tr></thead>
        <tbody>
          {list.map((i) => (
            <tr key={i.id}>
              <Td colSpan={2}>
                <form action={saveIngredient} className="flex gap-2">
                  <input type="hidden" name="id" value={i.id} />
                  <Input name="name" defaultValue={i.name} required />
                  <Input name="unit" defaultValue={i.unit} required className="w-28" />
                  <Button size="sm" variant="outline">Lưu</Button>
                </form>
              </Td>
              <Td>{i._count.dishes} món</Td>
              <Td>
                <form action={deleteIngredient}>
                  <input type="hidden" name="id" value={i.id} />
                  <Button size="sm" variant="ghost" className="text-brand-600">Xóa</Button>
                </form>
              </Td>
            </tr>
          ))}
        </tbody>
      </Table>
    </div>
  );
}
