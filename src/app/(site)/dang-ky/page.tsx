"use client";
import { useActionState } from "react";
import { register } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { site } from "@/config/site";

export default function RegisterPage() {
  const [state, action, pending] = useActionState(register, {});
  if (!site.allowSignup)
    return <div className="px-4 pt-12"><Card className="mx-auto max-w-sm p-6 text-center">Không cần tài khoản để đặt cỗ. <a href="/dat-co" className="text-brand-700 underline">Đặt cỗ ngay</a></Card></div>;
  return (
    <div className="px-4 pt-12">
    <Card className="mx-auto max-w-sm space-y-4 p-6">
      <h1 className="text-xl font-bold">Đăng ký</h1>
      <form action={action} className="space-y-3">
        <div><Label>Họ tên</Label><Input name="name" required /></div>
        <div><Label>Email</Label><Input name="email" type="email" required /></div>
        <div><Label>Mật khẩu</Label><Input name="password" type="password" minLength={6} required /></div>
        {state.error && <p className="text-sm text-brand-700">{state.error}</p>}
        <Button className="w-full" disabled={pending}>Đăng ký</Button>
      </form>
    </Card>
    </div>
  );
}
