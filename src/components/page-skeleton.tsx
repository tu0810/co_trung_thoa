/** Khung chờ hiện ngay khi chuyển trang, trong lúc máy chủ lấy dữ liệu */
export function PageSkeleton() {
  return (
    <div className="animate-pulse space-y-4" aria-busy="true" aria-label="Đang tải">
      <div className="h-8 w-48 rounded bg-slate-200" />
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((i) => <div key={i} className="h-20 rounded-xl bg-slate-100" />)}
      </div>
      <div className="h-64 rounded-xl bg-slate-100" />
    </div>
  );
}
