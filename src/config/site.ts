/**
 * THÔNG TIN CỬA HÀNG: sửa ở đây, cả web tự cập nhật.
 * Mục nào để trống thì web ẩn đi hoặc ghi "chưa nhập".
 */
export const site = {
  name: "Trung Thoa",
  phone: "", // ví dụ "0912345678"
  zalo: "", // số Zalo; để trống thì dùng số điện thoại
  address: "",
  areas: ["Vĩnh Ninh", "các xã lân cận"],

  /** Quá số mâm này trong 1 ngày thì trang quản trị cảnh báo */
  maxMamPerDay: 60,
  /** Phần trăm tiền cọc ghi trên phiếu báo giá */
  depositPercent: 30,

  /** Tài khoản nhận cọc, dùng để tạo mã VietQR. bin = mã ngân hàng 6 số (Vietcombank 970436, MB 970422...) */
  bank: { bin: "", bankName: "", account: "", owner: "" },

  /** Ảnh tiệc đã làm: bỏ ảnh vào public/tiec rồi khai báo ở đây */
  gallery: [] as { src: string; caption: string }[],
  /** Chỉ điền đánh giá thật của khách */
  reviews: [] as { name: string; event: string; text: string }[],

  /** Cho khách tự tạo tài khoản. Khách không cần tài khoản để đặt cỗ nên mặc định tắt. */
  allowSignup: false,
};

export const zaloNumber = () => site.zalo || site.phone;
