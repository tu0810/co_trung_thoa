import { backupNow } from "@/app/actions/system";
import { backupSupported, listBackups } from "@/lib/backup";
import { Button } from "@/components/ui/button";
import { Table, Td, Th } from "@/components/ui/table";

const time = (d: Date) => new Date(d.getTime() + 7 * 3600 * 1000).toISOString().slice(0, 16).replace("T", " ");

export default async function BackupPage({ searchParams }: { searchParams: Promise<{ loi?: string; ok?: string }> }) {
  const sp = await searchParams;
  const list = await listBackups();
  return (
    <div className="max-w-3xl space-y-4">
      <h1 className="text-2xl font-bold">Sao lưu dữ liệu</h1>
      {sp.loi && <p className="rounded bg-brand-50 p-2 text-sm text-brand-800">{sp.loi}</p>}
      {sp.ok && <p className="rounded bg-leaf-50 p-2 text-sm text-leaf-800">{sp.ok}</p>}
      {!backupSupported() ? (
        <p className="rounded-lg bg-leaf-50 p-4 text-sm">Web đang dùng PostgreSQL: hãy sao lưu bằng công cụ của nhà cung cấp cơ sở dữ liệu hoặc lệnh pg_dump.</p>
      ) : (
        <>
          <p className="text-sm text-slate-600">
            Web tự sao lưu mỗi ngày một lần khi có người mở trang quản trị, giữ 30 bản mới nhất trong thư mục <code>backups</code>. Nên tải bản mới về máy khác hoặc Google Drive mỗi tuần.
          </p>
          <form action={backupNow}><Button>Sao lưu ngay</Button></form>
          <Table>
            <thead><tr><Th>Bản sao lưu</Th><Th>Lúc</Th><Th className="text-right">Dung lượng</Th><Th /></tr></thead>
            <tbody>
              {list.map((b) => (
                <tr key={b.name}>
                  <Td className="font-mono text-xs">{b.name}</Td><Td className="whitespace-nowrap">{time(b.at)}</Td>
                  <Td className="text-right">{Math.ceil(b.size / 1024)} KB</Td>
                  <Td><a href={`/admin/sao-luu/tai?file=${encodeURIComponent(b.name)}`} className="text-leaf-700 underline">Tải về</a></Td>
                </tr>
              ))}
            </tbody>
          </Table>
          <details className="text-sm text-slate-600">
            <summary className="cursor-pointer font-medium text-slate-800">Cách khôi phục</summary>
            <ol className="mt-2 list-inside list-decimal space-y-1">
              <li>Tắt web (đóng cửa sổ chạy npm run dev hoặc dừng máy chủ).</li>
              <li>Đổi tên file <code>prisma/dev.db</code> hiện tại để giữ lại phòng khi cần.</li>
              <li>Chép bản sao lưu muốn dùng vào <code>prisma/</code> và đổi tên thành <code>dev.db</code>.</li>
              <li>Bật lại web.</li>
            </ol>
          </details>
        </>
      )}
    </div>
  );
}
