import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { createUser, deleteUser, updateUser } from "@/app/actions/system";
import { ROLE_LABEL, STAFF_PATHS } from "@/lib/roles";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/input";
import { Table, Td, Th } from "@/components/ui/table";
import { ConfirmButton } from "@/components/confirm-button";

export default async function AccountsPage({ searchParams }: { searchParams: Promise<{ loi?: string; ok?: string }> }) {
  const sp = await searchParams;
  const [me, users, customers] = await Promise.all([
    getSession(),
    prisma.user.findMany({ where: { role: { in: ["ADMIN", "STAFF"] } }, orderBy: [{ role: "asc" }, { name: "asc" }] }),
    prisma.user.count({ where: { role: "USER" } }),
  ]);
  const roleSelect = (name: string, value: string) => (
    <Select name={name} defaultValue={value} className="w-44">{["ADMIN", "STAFF"].map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</Select>
  );
  return (
    <div className="max-w-5xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold">Tài khoản</h1>
        <Link href="/admin/tai-khoan/mat-khau" className="text-sm text-leaf-700 underline">Đổi mật khẩu của tôi</Link>
      </div>
      {sp.loi && <p className="rounded bg-brand-50 p-2 text-sm text-brand-800">{sp.loi}</p>}
      {sp.ok && <p className="rounded bg-leaf-50 p-2 text-sm text-leaf-800">{sp.ok}</p>}
      <p className="max-w-3xl text-sm text-slate-600">
        <b>Nhân viên</b> chỉ vào được: Lịch cỗ, Đi chợ, Phiếu bếp và giao, Nhập hàng (tạo, sửa phiếu) và đổi mật khẩu của mình. Không thấy doanh thu, lãi, công nợ, báo cáo, cài đặt.
        <span className="sr-only">{STAFF_PATHS.join(", ")}</span>
      </p>
      <Table>
        <thead><tr><Th>Tên</Th><Th>Email</Th><Th>Quyền, đặt lại mật khẩu</Th><Th /></tr></thead>
        <tbody>
          {users.map((u) => (
            <tr key={u.id}>
              <Td className="font-medium">{u.name}{u.id === me?.user.id && <span className="ml-1 text-xs text-slate-500">(bạn)</span>}</Td>
              <Td>{u.email}</Td>
              <Td>
                <form action={updateUser} className="flex flex-wrap gap-2">
                  <input type="hidden" name="id" value={u.id} />
                  {roleSelect("role", u.role)}
                  <Input name="password" type="password" placeholder="Mật khẩu mới (bỏ trống nếu giữ)" autoComplete="new-password" className="w-60" aria-label={`Mật khẩu mới cho ${u.name}`} />
                  <Button size="sm" variant="outline">Lưu</Button>
                </form>
              </Td>
              <Td>{u.id !== me?.user.id && <form action={deleteUser}><input type="hidden" name="id" value={u.id} /><ConfirmButton message={`Xóa tài khoản ${u.name}?`} size="sm" variant="ghost" className="text-brand-600">Xóa</ConfirmButton></form>}</Td>
            </tr>
          ))}
        </tbody>
      </Table>
      {customers > 0 && <p className="text-sm text-slate-600">Ngoài ra có {customers} tài khoản khách đăng ký trên web.</p>}
      <Card className="max-w-3xl p-4">
        <h2 className="mb-3 font-semibold">Thêm tài khoản</h2>
        <form action={createUser} className="grid gap-3 sm:grid-cols-2">
          <div><Label htmlFor="name">Tên</Label><Input id="name" name="name" required /></div>
          <div><Label htmlFor="email">Email đăng nhập</Label><Input id="email" name="email" type="email" required autoComplete="off" /></div>
          <div><Label htmlFor="password">Mật khẩu (từ 8 ký tự)</Label><Input id="password" name="password" type="password" minLength={8} required autoComplete="new-password" /></div>
          <div><Label htmlFor="role">Quyền</Label>{roleSelect("role", "STAFF")}</div>
          <div><Button>Tạo tài khoản</Button></div>
        </form>
      </Card>
    </div>
  );
}
