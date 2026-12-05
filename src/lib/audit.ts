import { prisma } from "./prisma";
import { getSession } from "./auth";

/** Ghi nhật ký ai làm gì. Không bao giờ làm hỏng thao tác chính. */
export async function audit(action: string, detail?: string, link?: string) {
  try {
    const s = await getSession();
    await prisma.auditLog.create({ data: { userName: s?.user.name ?? s?.user.email ?? "?", action, detail, link } });
  } catch (e) {
    console.error("Không ghi được nhật ký", e);
  }
}
