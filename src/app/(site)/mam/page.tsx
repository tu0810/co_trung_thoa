import { prisma } from "@/lib/prisma";
import { TemplateCard } from "@/components/template-card";

export const metadata = { title: "Mâm cỗ mẫu và giá", description: "Các mâm cỗ mẫu kèm món và giá một mâm." };

export default async function TemplatesPage() {
  const templates = await prisma.mamTemplate.findMany({
    where: { active: true },
    include: { dishes: { include: { dish: true } } },
    orderBy: { pricePerMam: "asc" },
  });
  return (
    <div className="mx-auto max-w-6xl px-4 pt-10 space-y-6">
      <h1 className="font-display text-4xl font-bold">Mâm cỗ mẫu</h1>
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {templates.map((t) => <TemplateCard key={t.id} t={t} />)}
      </div>
    </div>
  );
}
