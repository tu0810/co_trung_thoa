# Cỗ Vĩnh Ninh – Web quản lý nấu cỗ thuê

Next.js 15 (App Router) · TypeScript · Tailwind v4 · UI kiểu shadcn · Prisma · NextAuth (ADMIN/USER) · Recharts.
Khách đặt theo **số mâm**. Toàn bộ giao diện tiếng Việt.

## Chạy local (3 lệnh)

```bash
cp .env.example .env      # mặc định SQLite, không cần cài DB
npm install
npm run setup             # tạo bảng + seed dữ liệu mẫu
npm run dev               # http://localhost:3000
```

Tài khoản mẫu:
| Vai trò | Email | Mật khẩu |
|---|---|---|
| ADMIN | admin@covinhninh.vn | admin123 |
| USER | khach@covinhninh.vn | khach123 |

Seed lại từ đầu: `npm run db:seed` (xoá sạch dữ liệu cũ).

## Dùng PostgreSQL thay SQLite

1. `prisma/schema.prisma`: đổi `provider = "sqlite"` → `provider = "postgresql"`.
2. `.env`: `DATABASE_URL="postgresql://user:pass@localhost:5432/covinhninh"`.
3. `npm run setup`.

(Prisma không cho đổi provider qua biến môi trường, nên phải sửa 1 dòng trong schema.)

## Chức năng

**Trang khách**: `/` trang chủ · `/mon` danh sách món (tìm, lọc nhóm) · `/mam`, `/mam/[id]` mâm mẫu · `/dat-co` đặt cỗ (chọn mâm mẫu hoặc tự chọn món, số mâm, ngày, địa điểm, liên hệ) · `/dang-nhap`, `/dang-ky`.

**Trang quản trị `/admin`** (middleware chỉ cho role ADMIN):
- **Tổng quan**: doanh thu / tiền hàng / chi phí khác / lãi / công nợ, biểu đồ theo ngày–tuần–tháng.
- **Đơn hàng**: lọc theo trạng thái, ngày, còn nợ; sửa thông tin, cọc, đã trả, trạng thái; sửa món riêng từng khách; chi phí phát sinh.
- **Đi chợ**: chọn ngày → gộp nguyên liệu mọi đơn trong ngày, kèm tiền hàng ước tính, in được.
- **Giá nguyên liệu**: bảng nhập giá theo ngày, nút copy giá hôm trước, hiện chênh lệch.
- **Nguyên liệu / Món ăn / Mâm mẫu**: CRUD, định mức nguyên liệu cho 1 mâm, upload ảnh (lưu `public/uploads`).

## Công thức

- Tiền hàng 1 mâm = Σ (định mức nguyên liệu của các món × giá mới nhất).
- Danh sách đi chợ ngày D = Σ (định mức × số mâm) cộng gộp theo nguyên liệu, các đơn ngày D (Đã cọc + Hoàn thành, tuỳ chọn gồm Báo giá).
- Lãi đơn = giá bán/mâm × số mâm − tiền hàng − chi phí khác.
- Công nợ = tổng tiền − cọc − đã thanh toán.

**Chốt giá vốn**: khi đơn chuyển sang *Đã cọc* hoặc *Hoàn thành* lần đầu, tiền hàng được tính theo giá lúc đó và lưu cố định vào `Order.lockedCost`. Giá bán/mâm lưu sẵn trên đơn. Vì vậy đổi giá nguyên liệu sau này không làm sai thống kê cũ. Muốn tính lại thì bấm “Chốt lại theo giá hiện tại” trong chi tiết đơn. Đơn chưa chốt dùng giá mới nhất để ước tính.

## Cấu trúc chính

```
prisma/schema.prisma, prisma/seed.ts
src/lib/cost.ts          # tính giá vốn, chốt giá, danh sách đi chợ
src/lib/auth.ts          # NextAuth + requireAdmin()
src/middleware.ts        # chặn /admin theo role
src/app/(site)/...       # trang khách
src/app/admin/...        # trang quản trị
src/app/actions/*.ts     # server actions
```
