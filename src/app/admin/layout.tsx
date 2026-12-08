export const dynamic = "force-dynamic";

import { prisma } from "@/lib/prisma";
import { site } from "@/config/site";
import { AdminNav } from "@/components/admin-nav";
import { getSession } from "@/lib/auth";
import { autoBackup } from "@/lib/backup";

export const metadata = { title: "Quản trị" };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const s = await getSession();
  const role = s?.user.role ?? "STAFF";
  const [newOrders] = await Promise.all([
    role === "ADMIN" ? prisma.order.count({ where: { status: "MOI" } }) : 0,
    role === "ADMIN" ? autoBackup() : null,
  ]);
  return (
    <div className="min-h-screen md:flex">
      <AdminNav name={site.name} newOrders={newOrders} role={role} />
      <main className="min-w-0 flex-1 p-4 pb-24 md:p-8 print:p-0">{children}</main>
    </div>
  );
}
