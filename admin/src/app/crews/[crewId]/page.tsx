import CrewDetailPage from "@/components/crew-detail-page";

export default async function CrewDetailRoute({ params }: { params: Promise<{ crewId: string }> }) {
  const { crewId } = await params;
  const parsedId = Number(crewId);
  if (!Number.isInteger(parsedId) || parsedId < 1) return <p className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">크루 번호가 올바르지 않습니다.</p>;
  return <CrewDetailPage crewId={parsedId} />;
}
