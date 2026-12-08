import type { NextAuthOptions } from "next-auth";
import { getServerSession } from "next-auth";
import { cache } from "react";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { prisma } from "./prisma";

export const authOptions: NextAuthOptions = {
  // Phiên 7 ngày; mỗi lần vào trang vẫn kiểm lại tài khoản trong database (getSession, middleware)
  session: { strategy: "jwt", maxAge: 7 * 24 * 3600 },
  pages: { signIn: "/dang-nhap" },
  providers: [
    Credentials({
      credentials: { email: {}, password: {} },
      async authorize(c) {
        if (!c?.email || !c.password) return null;
        const email = c.email.toLowerCase();
        if (locked(email)) throw new Error("LOCKED");
        const u = await prisma.user.findUnique({ where: { email } });
        if (!u || !(await bcrypt.compare(c.password, u.passwordHash))) { failed(email); return null; }
        fails.delete(email);
        return { id: u.id, name: u.name, email: u.email, role: u.role };
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.role = user.role;
        token.uid = user.id;
      }
      return token;
    },
    session({ session, token }) {
      session.user.role = token.role;
      session.user.id = token.uid;
      return session;
    },
  },
};

/** Quyền hiện tại của tài khoản trong database; null nếu đã bị xóa */
export async function currentRole(uid: string | undefined) {
  if (!uid) return null;
  const u = await prisma.user.findUnique({ where: { id: uid }, select: { role: true } });
  return u?.role ?? null;
}

/**
 * Phiên đăng nhập, quyền lấy lại từ database (bị xóa -> coi như chưa đăng nhập, bị hạ quyền -> mất quyền ngay).
 * Gọi nhiều lần trong 1 request (layout + trang) chỉ giải mã phiên và hỏi database 1 lần.
 */
export const getSession = cache(async () => {
  const s = await getServerSession(authOptions);
  if (!s) return null;
  const u = await prisma.user.findUnique({ where: { id: s.user.id }, select: { name: true, role: true } });
  if (!u) return null;
  s.user.role = u.role;
  s.user.name = u.name;
  return s;
});

/** Gọi đầu mỗi server action của chủ */
export async function requireAdmin() {
  const s = await getSession();
  if (s?.user.role !== "ADMIN") throw new Error("Không có quyền");
  return s;
}

/** Chủ hoặc nhân viên (nhập hàng, đi chợ) */
export async function requireStaff() {
  const s = await getSession();
  if (s?.user.role !== "ADMIN" && s?.user.role !== "STAFF") throw new Error("Không có quyền");
  return s;
}

// Chặn dò mật khẩu: sai 5 lần thì khóa email đó 15 phút (lưu trong bộ nhớ máy chủ)
const fails = new Map<string, { n: number; until: number }>();
function locked(email: string) {
  const f = fails.get(email);
  return !!f && f.until > Date.now();
}
function failed(email: string) {
  const f = fails.get(email) ?? { n: 0, until: 0 };
  f.n += 1;
  if (f.n >= 5) { f.until = Date.now() + 15 * 60 * 1000; f.n = 0; }
  fails.set(email, f);
}

/** Vai trò người đang thao tác nếu là chủ/nhân viên, ngược lại null. Dùng cho action trả lỗi thay vì ném lỗi. */
export async function staffRole() {
  const r = (await getSession())?.user.role;
  return r === "ADMIN" || r === "STAFF" ? r : null;
}
