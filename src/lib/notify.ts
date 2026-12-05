import { fmtDate } from "./utils";

/** Báo đơn mới qua Telegram nếu đã đặt TELEGRAM_BOT_TOKEN và TELEGRAM_CHAT_ID trong .env. Lỗi gửi không làm hỏng đơn. */
export async function notifyNewOrder(o: { id: string; customerName: string; phone: string; mamCount: number; eventDate: Date; location: string }) {
  const { TELEGRAM_BOT_TOKEN: token, TELEGRAM_CHAT_ID: chat_id, NEXTAUTH_URL } = process.env;
  if (!token || !chat_id) return;
  const text = `Đơn mới: ${o.customerName} · ${o.phone}\n${o.mamCount} mâm, ngày ${fmtDate(o.eventDate)}\n${o.location}\n${NEXTAUTH_URL}/admin/don/${o.id}`;
  try {
    const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id, text }),
      signal: AbortSignal.timeout(4000),
    });
    if (!r.ok) console.error("Telegram từ chối tin báo đơn mới:", r.status);
  } catch {
    console.error("Không gửi được tin báo đơn mới qua Telegram");
  }
}
