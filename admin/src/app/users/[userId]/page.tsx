import UserDetailPage from "@/components/user-detail-page";

export default async function UserDetailRoute({ params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params;
  const parsedId = Number(userId);
  if (!Number.isInteger(parsedId) || parsedId < 1) return <p className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">회원 번호가 올바르지 않습니다.</p>;
  return <UserDetailPage userId={parsedId} />;
}
