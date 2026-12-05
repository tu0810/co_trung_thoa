import { prisma } from "./prisma";
import { latestPrices } from "./cost";

/** Dữ liệu chung cho form phiếu nhập */
export async function purchaseFormData() {
  const [ingredients, suppliers, prices] = await Promise.all([
    prisma.ingredient.findMany({ orderBy: { name: "asc" } }),
    prisma.supplier.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
    latestPrices(),
  ]);
  return {
    ingredients: ingredients.map((i) => ({ id: i.id, name: i.name, unit: i.unit, price: prices.get(i.id) ?? 0 })),
    suppliers: suppliers.map((s) => ({ id: s.id, name: s.name })),
  };
}
