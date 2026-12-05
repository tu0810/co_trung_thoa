export const dynamic = "force-dynamic";

import { prisma } from "@/lib/prisma";
import { site } from "@/config/site";
import { AdminNav } from "@/components/admin-nav";

export const metadata = { title: "Quản trị" };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const newOrders = await prisma.order.count({ where: { status: "MOI" } });
  return (
    <div className="min-h-screen md:flex">
      <AdminNav name={site.name} newOrders={newOrders} />
      <main className="min-w-0 flex-1 p-4 pb-24 md:p-8 print:p-0">{children}</main>
    </div>
  );
}
