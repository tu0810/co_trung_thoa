# Trung Thoa – Web quản lý nấu cỗ thuê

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
| STAFF (nhân viên) | nhanvien@covinhninh.vn | nhanvien123 |

Seed lại từ đầu: `npm run db:seed` (xoá sạch dữ liệu cũ).

**Sau khi kéo code mới về** (có thay đổi cấu trúc dữ liệu): tắt web rồi chạy `npm run db:upgrade`. Lệnh này thêm bảng mới và chuyển dữ liệu cũ, chạy lại nhiều lần vẫn an toàn, không xóa dữ liệu.

## Chạy bản nhanh (production) khi dùng thật

`npm run dev` là chế độ lập trình: mỗi trang được biên dịch lại khi mở lần đầu nên rất chậm (vài giây mỗi trang). Khi dùng thật hãy chạy bản production, nhanh hơn khoảng 10 lần:

```bash
# tắt npm run dev trước (Ctrl+C)
npm run db:upgrade   # chỉ cần khi vừa kéo code mới, an toàn với dữ liệu cũ
npm run prod         # build rồi chạy ở http://localhost:3000
```

Lần sau không đổi code thì chỉ cần `npm start` (không phải build lại). Sửa code xong thì chạy lại `npm run prod`.

## Dùng PostgreSQL thay SQLite

1. `prisma/schema.prisma`: đổi `provider = "sqlite"` → `provider = "postgresql"`.
2. `.env`: `DATABASE_URL="postgresql://user:pass@localhost:5432/trungthoa"`.
3. `npm run setup`.

(Prisma không cho đổi provider qua biến môi trường, nên phải sửa 1 dòng trong schema.)

## Chức năng

**Cấu hình cửa hàng**: sửa `src/config/site.ts` (số điện thoại, Zalo, tài khoản nhận cọc, số mâm tối đa mỗi ngày, ảnh tiệc, đánh giá). Nội dung trang cỗ cưới, cỗ giỗ ở `src/config/services.ts`. Báo đơn mới qua Telegram: điền `TELEGRAM_BOT_TOKEN` và `TELEGRAM_CHAT_ID` trong `.env`.

**Trang khách**: `/` trang chủ · `/mon` danh sách món (tìm, lọc nhóm) · `/mam`, `/mam/[id]` mâm mẫu · `/dat-co` đặt cỗ (chọn mâm mẫu hoặc tự chọn món, số mâm, ngày, địa điểm, liên hệ) · `/dang-nhap`, `/dang-ky`.

**Trang quản trị `/admin`** (middleware chỉ cho role ADMIN):
- **Hôm nay**: đơn mới cần gọi, cỗ sắp tới, khách còn nợ; doanh thu / tiền hàng / chi phí khác / lãi, biểu đồ theo ngày–tuần–tháng.
- **Đơn hàng**: lọc theo trạng thái, ngày, còn nợ; sửa thông tin, cọc, đã trả, trạng thái; sửa món riêng từng khách; chi phí phát sinh.
- **Lịch cỗ**: số mâm theo ngày, tô đỏ ngày quá tải. **Phiếu báo giá** `/bao-gia/[id]`: in hoặc gửi link, kèm mã VietQR chuyển cọc.
- **Đi chợ**: chọn ngày → gộp nguyên liệu mọi đơn trong ngày, kèm tiền hàng ước tính, in được.
- **Nhập hàng**: mỗi lần mua là một phiếu (ngày, nhà cung cấp hoặc mua lẻ, các dòng nguyên liệu / số lượng / đơn giá hoặc thành tiền, trả ngay). Nguyên liệu chưa có thì thêm ngay trong phiếu.
- **Nhà cung cấp**: công nợ theo khoảng ngày bất kỳ (nợ đầu kỳ, nhập, trả, nợ cuối kỳ), sổ chi tiết, ghi trả tiền nhiều lần. Nợ âm = trả dư. Nhà đã có giao dịch không xóa được, chỉ ngừng lấy hàng.
- **Bảng giá**: giá mới nhất của từng nguyên liệu, tự lấy từ phiếu nhập (bình quân nếu một ngày nhập nhiều lần); sửa tay khi cần.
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

## Quản trị: các phần chính

- **Thu tiền khách**: mỗi lần thu là một dòng (cọc, thanh toán, hoàn trả; tiền mặt hoặc chuyển khoản). Ghi cọc cho đơn mới tự chuyển đơn sang Đã cọc. Đơn hủy: tiền khách đã trả mà không hoàn lại được tính vào doanh thu.
- **Phiếu bếp và giao** `/admin/phieu-bep`: tổng số mâm mỗi món trong ngày cho bếp, thứ tự giao theo giờ ăn, mỗi đơn một phiếu giao (in mỗi phiếu một trang), ghi số tiền cần thu khi giao.
- **Chi phí chung** `/admin/chi-phi` và **Nhân công** `/admin/nhan-cong`: chấm công nhiều thợ một lúc theo cỗ, trả công nhiều lần, xem còn nợ thợ. Công thợ gắn với cỗ được trừ vào lãi của cỗ đó.
- **Báo cáo** `/admin/bao-cao`: lãi lỗ 12 tháng theo hai cách (theo định mức món và theo tiền chợ thực chi), theo mâm, theo món, theo nhà cung cấp, so giá giữa các nhà; xuất CSV mở bằng Excel.
- **Tồn kho** `/admin/ton-kho`: bật "Theo dõi tồn" cho đồ khô ở trang Nguyên liệu; Đi chợ tự trừ phần còn trong kho. **Hao hụt %** của nguyên liệu được cộng vào lượng cần mua và tiền hàng.
- **Tài khoản** `/admin/tai-khoan`: chủ (toàn quyền) và nhân viên (chỉ Lịch cỗ, Đi chợ, Phiếu bếp, Nhập hàng). **Nhật ký** `/admin/nhat-ky` ghi ai làm gì. **Sao lưu** `/admin/sao-luu`: tự sao lưu mỗi ngày, giữ 30 bản trong `backups/`.

## Trước khi đưa web lên mạng

1. Đổi mật khẩu tài khoản admin mẫu (trang Hôm nay sẽ nhắc nếu còn dùng `admin123`), xóa các tài khoản demo.
2. Đặt `NEXTAUTH_SECRET` là chuỗi ngẫu nhiên dài (ví dụ chạy `npx auth secret` hoặc `openssl rand -base64 32`) và `NEXTAUTH_URL` là địa chỉ web thật.
3. Điền thông tin cửa hàng trong `src/config/site.ts`. Đăng ký tài khoản khách đang tắt (`allowSignup: false`).
4. Ảnh món và mâm đang lưu trong `public/uploads` trên ổ đĩa máy chủ. Dùng máy chủ có ổ đĩa lâu dài (VPS); nếu dùng Vercel hoặc dịch vụ tương tự thì phải chuyển sang lưu ảnh trên dịch vụ lưu trữ riêng.
5. SQLite hợp với một máy chủ. Muốn chạy nhiều máy hoặc dùng hosting không có ổ đĩa thì chuyển sang PostgreSQL (xem trên) và sao lưu bằng công cụ của PostgreSQL.
6. Đặt lịch chép thư mục `backups/` sang nơi khác (Google Drive, máy khác).
7. Web đã có: khóa đăng nhập 15 phút sau 5 lần sai, chống spam form đặt cỗ (ô ẩn, giới hạn 5 đơn / 10 phút mỗi địa chỉ mạng), chặn nhúng trang vào web khác. Các giới hạn này lưu trong bộ nhớ nên sẽ đặt lại khi khởi động lại máy chủ.
