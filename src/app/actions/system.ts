"use server";
import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSession, requireAdmin, requireStaff } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { createBackup } from "@/lib/backup";
import { ROLE_LABEL } from "@/lib/roles";

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const back = (path: string, key: "loi" | "ok", msg: string) => redirect(`${path}?${key}=${encodeURIComponent(msg)}`);
const ROLES = ["ADMIN", "STAFF"];

export async function createUser(fd: FormData) {
  await requireAdmin();
  const email = str(fd, "email").toLowerCase();
  const name = str(fd, "name");
  const password = String(fd.get("password") ?? "");
  const role = ROLES.includes(str(fd, "role")) ? str(fd, "role") : "STAFF";
  if (!name || !email || password.length < 8) back("/admin/tai-khoan", "loi", "Nhập tên, email và mật khẩu từ 8 ký tự.");
  if (await prisma.user.findUnique({ where: { email } })) back("/admin/tai-khoan", "loi", "Email này đã có tài khoản.");
  await prisma.user.create({ data: { name, email, role, passwordHash: await bcrypt.hash(password, 10) } });
  await audit(`Tạo tài khoản ${ROLE_LABEL[role]}`, `${name} (${email})`, "/admin/tai-khoan");
  back("/admin/tai-khoan", "ok", `Đã tạo tài khoản cho ${name}.`);
}

export async function updateUser(fd: FormData) {
  const s = await requireAdmin();
  const id = str(fd, "id");
  const role = str(fd, "role");
  const password = String(fd.get("password") ?? "");
  const u = await prisma.user.findUniqueOrThrow({ where: { id } });
  const data: { role?: string; passwordHash?: string } = {};
  if (ROLES.includes(role) && role !== u.role) {
    if (id === s.user.id) back("/admin/tai-khoan", "loi", "Không tự đổi quyền của chính mình.");
    data.role = role;
  }
  if (password) {
    if (password.length < 8) back("/admin/tai-khoan", "loi", "Mật khẩu mới cần từ 8 ký tự.");
    data.passwordHash = await bcrypt.hash(password, 10);
  }
  if (!Object.keys(data).length) return;
  await prisma.user.update({ where: { id }, data });
  await audit(data.role ? `Đổi quyền thành ${ROLE_LABEL[data.role]}` : "Đặt lại mật khẩu", `${u.name} (${u.email})`, "/admin/tai-khoan");
  back("/admin/tai-khoan", "ok", `Đã cập nhật ${u.name}.`);
}

export async function deleteUser(fd: FormData) {
  const s = await requireAdmin();
  const id = str(fd, "id");
  if (id === s.user.id) back("/admin/tai-khoan", "loi", "Không xóa được chính mình.");
  const u = await prisma.user.delete({ where: { id } });
  await audit("Xóa tài khoản", `${u.name} (${u.email})`, "/admin/tai-khoan");
  revalidatePath("/admin/tai-khoan");
}

export async function changeOwnPassword(fd: FormData) {
  const s = await requireStaff();
  const u = await prisma.user.findUniqueOrThrow({ where: { id: s.user.id } });
  const next = String(fd.get("next") ?? "");
  if (!(await bcrypt.compare(String(fd.get("current") ?? ""), u.passwordHash))) back("/admin/tai-khoan/mat-khau", "loi", "Mật khẩu hiện tại không đúng.");
  if (next.length < 8) back("/admin/tai-khoan/mat-khau", "loi", "Mật khẩu mới cần từ 8 ký tự.");
  if (next !== String(fd.get("again") ?? "")) back("/admin/tai-khoan/mat-khau", "loi", "Hai lần nhập mật khẩu mới không khớp.");
  await prisma.user.update({ where: { id: u.id }, data: { passwordHash: await bcrypt.hash(next, 10) } });
  await audit("Đổi mật khẩu của mình", u.email);
  back("/admin/tai-khoan/mat-khau", "ok", "Đã đổi mật khẩu.");
}

export async function backupNow() {
  await requireAdmin();
  const s = await getSession();
  let name = "";
  try {
    name = await createBackup();
  } catch (e) {
    back("/admin/sao-luu", "loi", (e as Error).message);
  }
  await audit("Sao lưu dữ liệu", `${name} (${s?.user.name})`, "/admin/sao-luu");
  back("/admin/sao-luu", "ok", `Đã sao lưu: ${name}`);
}
