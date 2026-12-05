import QRCode from "qrcode";

const f = (id: string, v: string) => id + String(v.length).padStart(2, "0") + v;

/** CRC-16/CCITT-FALSE */
function crc16(s: string) {
  let c = 0xffff;
  for (const ch of s) {
    c ^= ch.charCodeAt(0) << 8;
    for (let i = 0; i < 8; i++) c = c & 0x8000 ? ((c << 1) ^ 0x1021) & 0xffff : (c << 1) & 0xffff;
  }
  return c.toString(16).toUpperCase().padStart(4, "0");
}

/** Chuỗi VietQR chuyển khoản tới số tài khoản. Nội dung chỉ dùng chữ không dấu. */
export function vietQrPayload(bin: string, account: string, amount?: number, content?: string) {
  const acc = f("00", "A000000727") + f("01", f("00", bin) + f("01", account)) + f("02", "QRIBFTTA");
  const body =
    f("00", "01") + f("01", amount ? "12" : "11") + f("38", acc) + f("53", "704") +
    (amount ? f("54", String(Math.round(amount))) : "") + f("58", "VN") + (content ? f("62", f("08", content)) : "") + "6304";
  return body + crc16(body);
}

export const qrSvg = (payload: string) => QRCode.toString(payload, { type: "svg", margin: 1, errorCorrectionLevel: "M" });
