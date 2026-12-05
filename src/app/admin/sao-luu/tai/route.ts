import { readFile } from "fs/promises";
import path from "path";
import { getSession } from "@/lib/auth";
import { BACKUP_DIR } from "@/lib/backup";

export async function GET(req: Request) {
  const s = await getSession();
  if (s?.user.role !== "ADMIN") return new Response("Không có quyền", { status: 403 });
  const name = new URL(req.url).searchParams.get("file") ?? "";
  // Chỉ nhận đúng tên file sao lưu, không cho đi ra thư mục khác
  if (!/^du-lieu-[\d-]+\.db$/.test(name)) return new Response("Tên file không hợp lệ", { status: 400 });
  try {
    const buf = await readFile(path.join(BACKUP_DIR, name));
    return new Response(buf, { headers: { "Content-Type": "application/octet-stream", "Content-Disposition": `attachment; filename="${name}"` } });
  } catch {
    return new Response("Không thấy file", { status: 404 });
  }
}
