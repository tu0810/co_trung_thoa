import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { site } from "@/config/site";
import { getSession } from "@/lib/auth";
import { fmtDate, orderTotal, vnd } from "@/lib/utils";
import { qrSvg, vietQrPayload } from "@/lib/vietqr";
import { QuoteActions } from "@/components/quote-actions";

export const metadata: Metadata = { title: "Phiếu báo giá", robots: { index: false } };

/** Phiếu báo giá gửi khách: ai có link đều xem được, nên không hiện số điện thoại và tiền vốn */
export default async function QuotePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [o, session] = await Promise.all([
    prisma.order.findUnique({ where: { id }, include: { dishes: { include: { dish: true } }, charges: { orderBy: { createdAt: "asc" } } } }),
    getSession(),
  ]);
  if (!o || o.status === "HUY") notFound();
  const admin = session?.user.role === "ADMIN";
  const total = orderTotal(o);
  const paid = o.deposit + o.paid;
  const deposit = Math.ceil((total * site.depositPercent) / 100 / 100000) * 100000;
  const { bin, account, owner, bankName } = site.bank;
  const code = `COC ${o.id.slice(-6).toUpperCase()}`;
  const qr = paid === 0 && bin && account ? await qrSvg(vietQrPayload(bin, account, deposit, code)) : null;
  const row = "flex justify-between gap-4 py-2";

  return (
    <div className="mx-auto max-w-2xl px-4 py-6 print:py-0">
      {admin && <QuoteActions />}
      <article className="rounded-xl border p-6 sm:p-8 print:border-0 print:p-0">
        <header className="flex items-start justify-between gap-4 border-b-2 border-leaf-700 pb-4">
          <div>
            <div className="font-display text-3xl font-bold text-brand-700">{site.name}</div>
            <div className="text-sm text-slate-600">{[site.address, site.phone].filter(Boolean).join(", ") || "Dịch vụ nấu cỗ thuê"}</div>
          </div>
          <h1 className="text-right text-lg font-semibold">Phiếu báo giá</h1>
        </header>
        <dl className="divide-y border-b text-sm">
          <div className={row}><dt className="text-slate-600">Khách hàng</dt><dd className="font-medium">{o.customerName}</dd></div>
          <div className={row}><dt className="text-slate-600">Ngày tổ chức</dt><dd className="font-medium">{fmtDate(o.eventDate)}</dd></div>
          <div className={row}><dt className="text-slate-600">Địa điểm</dt><dd className="text-right font-medium">{o.location}</dd></div>
        </dl>
        <h2 className="mb-2 mt-5 font-semibold">Mỗi mâm có {o.dishes.length} món</h2>
        <ol className="list-inside list-decimal gap-x-6 text-sm leading-7 sm:columns-2">{o.dishes.map((d) => <li key={d.id}>{d.dish.name}</li>)}</ol>
        <dl className="mt-5 border-t pt-2">
          {o.charges.length > 0 && (
            <>
              <div className={row}><dt>{o.mamCount} mâm × {vnd(o.pricePerMam)}</dt><dd>{vnd(o.mamCount * o.pricePerMam)}</dd></div>
              {o.charges.map((c) => (
                <div key={c.id} className={row}><dt>{c.amount < 0 ? "Giảm giá: " : ""}{c.name}</dt><dd>{c.amount < 0 ? "−" : "+"}{vnd(Math.abs(c.amount))}</dd></div>
              ))}
            </>
          )}
          <div className={row}><dt>{o.charges.length ? "Tổng cộng" : `${o.mamCount} mâm × ${vnd(o.pricePerMam)}`}</dt><dd className="text-xl font-bold text-brand-700">{vnd(total)}</dd></div>
          {paid > 0 ? (
            <>
              <div className={row}><dt>Đã nhận</dt><dd>{vnd(paid)}</dd></div>
              <div className={row}><dt>Còn lại</dt><dd className="font-semibold">{vnd(Math.max(0, total - paid))}</dd></div>
            </>
          ) : (
            <div className={row}><dt>Tiền cọc giữ ngày ({site.depositPercent}%)</dt><dd className="font-semibold">{vnd(deposit)}</dd></div>
          )}
        </dl>
        {qr && (
          <div className="mt-4 flex items-center gap-5 rounded-lg bg-leaf-50 p-4 text-sm">
            <div className="w-36 shrink-0 bg-white" dangerouslySetInnerHTML={{ __html: qr }} />
            <div className="space-y-1">
              <div className="font-semibold">Quét mã để chuyển cọc</div>
              <div>{bankName} {account}</div>
              <div>{owner}</div>
              <div>Nội dung: {code}</div>
            </div>
          </div>
        )}
        {admin && paid === 0 && !qr && (
          <p className="mt-4 rounded-lg bg-leaf-50 p-4 text-sm print:hidden">Mã QR chuyển cọc sẽ hiện ở đây khi bạn nhập tài khoản ngân hàng trong src/config/site.ts. Khách không thấy dòng này.</p>
        )}
      </article>
    </div>
  );
}
