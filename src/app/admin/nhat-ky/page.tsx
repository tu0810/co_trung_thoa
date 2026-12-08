import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Table, Td, Th } from "@/components/ui/table";
import { GetForm } from "@/components/get-form";

const time = (d: Date) => new Date(d.getTime() + 7 * 3600 * 1000).toISOString().slice(0, 16).replace("T", " ").split(" ").map((x, i) => (i ? x : x.split("-").reverse().join("/"))).join(" ");

export default async function LogPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = "" } = await searchParams;
  const k = q.trim();
  const logs = await prisma.auditLog.findMany({
    where: k ? { OR: [{ userName: { contains: k } }, { action: { contains: k } }, { detail: { contains: k } }] } : undefined,
    orderBy: { createdAt: "desc" },
    take: 300,
  });
  return (
    <div className="max-w-5xl space-y-4">
      <h1 className="text-2xl font-bold">Nhật ký thao tác</h1>
      <p className="text-sm text-slate-600">Ghi lại ai thu tiền, sửa đơn, nhập hàng, trả nợ, chấm công, đổi tài khoản. Hiện 300 dòng mới nhất.</p>
      <GetForm className="flex gap-2"><Input name="q" defaultValue={q} placeholder="Tìm theo người, việc, tên khách" className="max-w-sm" /><Button variant="outline">Tìm</Button></GetForm>
      {logs.length === 0 ? <p className="text-slate-600">Chưa có thao tác nào được ghi.</p> : (
        <Table>
          <thead><tr><Th>Lúc</Th><Th>Người</Th><Th>Việc</Th><Th>Chi tiết</Th></tr></thead>
          <tbody>
            {logs.map((l) => (
              <tr key={l.id}>
                <Td className="whitespace-nowrap text-slate-600">{time(l.createdAt)}</Td>
                <Td className="whitespace-nowrap">{l.userName}</Td>
                <Td>{l.link ? <Link href={l.link} className="text-leaf-700 underline">{l.action}</Link> : l.action}</Td>
                <Td className="text-slate-600">{l.detail}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </div>
  );
}
