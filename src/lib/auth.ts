import type { NextAuthOptions } from "next-auth";
import { getServerSession } from "next-auth";
import { cache } from "react";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { prisma } from "./prisma";

export const authOptions: NextAuthOptions = {
  session: { strategy: "jwt" },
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

/** Gọi nhiều lần trong 1 request (layout + trang) chỉ giải mã phiên 1 lần */
export const getSession = cache(() => getServerSession(authOptions));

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
