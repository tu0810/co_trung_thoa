/** Nhân viên (STAFF) chỉ vào được các trang làm việc hằng ngày, không thấy báo cáo tiền, công nợ, cài đặt */
export const STAFF_PATHS = ["/admin/lich", "/admin/di-cho", "/admin/phieu-bep", "/admin/nhap", "/admin/tai-khoan/mat-khau"];
export const staffAllowed = (path: string) => STAFF_PATHS.some((p) => path === p || path.startsWith(p + "/") || path.startsWith(p + "?"));
export const ROLE_LABEL: Record<string, string> = { ADMIN: "Chủ (toàn quyền)", STAFF: "Nhân viên", USER: "Khách" };
