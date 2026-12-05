import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { Card } from "@/components/ui/card";
import { fmtDate, vnd } from "@/lib/utils";

export default async function Success({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const { id } = await searchParams;
  const o = id ? await prisma.order.findUnique({ where: { id } }) : null;
  return (
    <Card className="mx-auto max-w-lg space-y-3 p-8 text-center">
      <div className="text-4xl">🎉</div>
      <h1 className="text-2xl font-bold">Đã nhận yêu cầu đặt cỗ</h1>
      {o && (
        <p className="text-slate-600">
          {o.mamCount} mâm · ngày {fmtDate(o.eventDate)} · tạm tính {vnd(o.mamCount * o.pricePerMam)}.
          <br />Chúng tôi sẽ gọi lại số <b>{o.phone}</b> để báo giá và nhận cọc.
        </p>
      )}
      <Link href="/" className="text-red-700 underline">Về trang chủ</Link>
    </Card>
  );
}
