"use client";
import { Suspense, useState } from "react";
import Link from "next/link";
import { signIn } from "next-auth/react";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Card } from "@/components/ui/card";

function LoginForm() {
  const callbackUrl = useSearchParams().get("callbackUrl") ?? "/";
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    const fd = new FormData(e.currentTarget);
    const res = await signIn("credentials", { email: fd.get("email"), password: fd.get("password"), redirect: false });
    setLoading(false);
    if (res?.error) return setError("Sai email hoặc mật khẩu.");
    window.location.href = callbackUrl;
  }

  return (
    <Card className="mx-auto max-w-sm space-y-4 p-6">
      <h1 className="text-xl font-bold">Đăng nhập</h1>
      <form onSubmit={onSubmit} className="space-y-3">
        <div><Label>Email</Label><Input name="email" type="email" required /></div>
        <div><Label>Mật khẩu</Label><Input name="password" type="password" required /></div>
        {error && <p className="text-sm text-red-700">{error}</p>}
        <Button className="w-full" disabled={loading}>{loading ? "..." : "Đăng nhập"}</Button>
      </form>
      <p className="text-sm">Chưa có tài khoản? <Link href="/dang-ky" className="text-red-700 underline">Đăng ký</Link></p>
    </Card>
  );
}

export default function LoginPage() {
  return <Suspense><LoginForm /></Suspense>;
}
