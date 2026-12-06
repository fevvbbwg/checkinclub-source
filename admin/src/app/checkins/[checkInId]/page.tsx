import CheckinDetailPage from "@/components/checkin-detail-page";

export default async function CheckinDetailRoute({ params }: { params: Promise<{ checkInId: string }> }) {
  const { checkInId } = await params;
  const parsedId = Number(checkInId);
  if (!Number.isSafeInteger(parsedId) || parsedId < 1) return <p className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">체크인 ID가 올바르지 않습니다.</p>;
  return <CheckinDetailPage checkInId={parsedId} />;
}
