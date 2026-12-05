"use server";
import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";

export async function register(_: { error?: string }, fd: FormData): Promise<{ error?: string }> {
  const name = String(fd.get("name") || "").trim();
  const email = String(fd.get("email") || "").trim().toLowerCase();
  const password = String(fd.get("password") || "");
  if (!name || !email || password.length < 6) return { error: "Nhập đủ thông tin, mật khẩu tối thiểu 6 ký tự." };
  if (await prisma.user.findUnique({ where: { email } })) return { error: "Email đã được dùng." };
  await prisma.user.create({ data: { name, email, passwordHash: await bcrypt.hash(password, 10) } });
  redirect("/dang-nhap");
}
