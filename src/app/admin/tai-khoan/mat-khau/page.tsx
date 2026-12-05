import { changeOwnPassword } from "@/app/actions/system";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";

export default async function PasswordPage({ searchParams }: { searchParams: Promise<{ loi?: string; ok?: string }> }) {
  const sp = await searchParams;
  return (
    <Card className="max-w-md space-y-4 p-6">
      <h1 className="text-xl font-bold">Đổi mật khẩu</h1>
      {sp.loi && <p className="rounded bg-brand-50 p-2 text-sm text-brand-800">{sp.loi}</p>}
      {sp.ok && <p className="rounded bg-leaf-50 p-2 text-sm text-leaf-800">{sp.ok}</p>}
      <form action={changeOwnPassword} className="space-y-3">
        <div><Label htmlFor="current">Mật khẩu hiện tại</Label><Input id="current" name="current" type="password" required autoComplete="current-password" /></div>
        <div><Label htmlFor="next">Mật khẩu mới (từ 8 ký tự)</Label><Input id="next" name="next" type="password" minLength={8} required autoComplete="new-password" /></div>
        <div><Label htmlFor="again">Nhập lại mật khẩu mới</Label><Input id="again" name="again" type="password" minLength={8} required autoComplete="new-password" /></div>
        <Button className="w-full">Đổi mật khẩu</Button>
      </form>
    </Card>
  );
}
