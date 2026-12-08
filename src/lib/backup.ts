import { mkdir, readdir, stat, unlink } from "fs/promises";
import path from "path";
import { prisma } from "./prisma";

export const BACKUP_DIR = path.join(process.cwd(), "backups");
const KEEP = 30;
const isSqlite = () => (process.env.DATABASE_URL ?? "").startsWith("file:");
export const backupSupported = isSqlite;

/** Danh sách bản sao lưu, mới nhất trước */
export async function listBackups() {
  try {
    const names = (await readdir(BACKUP_DIR)).filter((n) => /^du-lieu-[\d-]+\.db$/.test(n));
    const files = await Promise.all(names.map(async (name) => ({ name, ...(await stat(path.join(BACKUP_DIR, name))) })));
    return files.map((f) => ({ name: f.name, size: f.size, at: f.mtime })).sort((a, b) => b.at.getTime() - a.at.getTime());
  } catch {
    return [];
  }
}

/** Sao lưu cơ sở dữ liệu SQLite ra một file (VACUUM INTO chép an toàn khi web đang chạy), giữ 30 bản mới nhất */
export async function createBackup() {
  if (!isSqlite()) throw new Error("Chỉ tự sao lưu được khi dùng SQLite. Với PostgreSQL hãy dùng pg_dump.");
  await mkdir(BACKUP_DIR, { recursive: true });
  const stamp = new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 19).replace(/[T:]/g, "-");
  const file = path.join(BACKUP_DIR, `du-lieu-${stamp}.db`);
  await prisma.$executeRawUnsafe(`VACUUM INTO '${file.replace(/'/g, "''")}'`);
  for (const old of (await listBackups()).slice(KEEP)) await unlink(path.join(BACKUP_DIR, old.name));
  return path.basename(file);
}

/** Tự sao lưu nếu bản mới nhất đã quá 24 giờ. Lỗi thì bỏ qua, không làm hỏng trang. */
// Chỉ kiểm tra thư mục sao lưu tối đa 10 phút/lần, không phải mỗi lần mở trang
let lastCheck = 0;
export async function autoBackup() {
  if (!isSqlite() || Date.now() - lastCheck < 10 * 60 * 1000) return;
  lastCheck = Date.now();
  try {
    const last = (await listBackups())[0];
    if (!last || Date.now() - last.at.getTime() > 24 * 3600 * 1000) await createBackup();
  } catch (e) {
    console.error("Tự sao lưu thất bại", e);
  }
}
