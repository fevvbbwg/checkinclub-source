"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/admin-shell";
import { deleteAdminCrew, getAdminCrews, getAdminCrewOverview, watchAdminRecordEvents, type AdminCrew, type AdminCrewOverview } from "@/services/adminApi";
import { FolderKanban, Search, Trash2, Users, X } from "lucide-react";

export default function CrewsPage() {
  const [crews, setCrews] = useState<AdminCrew[]>([]);
  const [overview, setOverview] = useState<Record<number, AdminCrewOverview>>({});
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCrew, setSelectedCrew] = useState<AdminCrew | null>(null);
  const [totalCrews, setTotalCrews] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let active = true;
    let controller: AbortController | undefined;
    const load = () => {
      controller?.abort();
      controller = new AbortController();
      const requestController = controller;
      Promise.all([getAdminCrews(searchQuery, 0, 100, requestController.signal), getAdminCrewOverview(requestController.signal)])
        .then(([page, activity]) => { if (active) { setCrews(page.content); setTotalCrews(page.totalElements); setOverview(Object.fromEntries(activity.map((item) => [item.crewId, item]))); setError(""); } })
        .catch((cause) => { if (active && !requestController.signal.aborted) setError(cause instanceof Error ? cause.message : "크루 목록을 불러오지 못했습니다."); })
        .finally(() => { if (active) setLoading(false); });
    };
    load();
    const activityController = new AbortController();
    void watchAdminRecordEvents("USER_ACTIVITY", load, activityController.signal);
    const interval = window.setInterval(load, 10000);
    return () => { active = false; controller?.abort(); activityController.abort(); window.clearInterval(interval); };
  }, [searchQuery]);

  async function handleDelete(crew: AdminCrew) {
    if (!window.confirm(`'${crew.name}' 크루를 삭제할까요? 이 작업은 되돌릴 수 없습니다.`)) return;
    setDeleting(true);
    setError("");
    try {
      await deleteAdminCrew(crew.crewId);
      setCrews((current) => current.filter((item) => item.crewId !== crew.crewId));
      setTotalCrews((count) => Math.max(0, count - 1));
      setSelectedCrew(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "크루를 삭제하지 못했습니다.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div>
      <PageHeader eyebrow="CREW MANAGEMENT" title="크루 관리" description="크루별 최근 7일 체크인과 처리할 신고를 확인합니다." />
      <div className="mb-4 flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5">
        <Search size={16} className="text-slate-400" />
        <input value={searchQuery} onChange={(event) => { setLoading(true); setError(""); setSearchQuery(event.target.value); }} placeholder="크루명 검색" className="w-full bg-transparent text-sm outline-none" />
        <span className="shrink-0 text-xs text-slate-400">총 {totalCrews}개</span>
      </div>
      {error && <p role="alert" className="mb-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}

      {loading ? (
        <p className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-400">불러오는 중...</p>
      ) : crews.length === 0 ? (
        <p className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-400">크루 데이터가 없습니다.</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {crews.map((crew) => (
            <button key={crew.crewId} onClick={() => setSelectedCrew(crew)} className="rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:border-slate-300 hover:shadow-md">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-xl bg-slate-100 text-slate-500">
                    {crew.coverImageUrl ? <img src={crew.coverImageUrl} alt="" className="size-full object-cover" /> : <FolderKanban size={20} />}
                  </div>
                  <div>
                    <h2 className="font-bold text-slate-900">{crew.name}</h2>
                    <p className="mt-1 text-xs text-slate-400">#{crew.crewId} · {crew.crewType}</p>
                  </div>
                </div>
                <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${crew.isPublic ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>
                  {crew.isPublic ? "공개" : "비공개"}
                </span>
              </div>
              <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4 text-xs">
                <span className="text-slate-500">{crew.trackTheme || "주제 미설정"}</span>
                <span className="flex items-center gap-1 font-semibold text-slate-700"><Users size={14} />{crew.currentMembersCount} / {crew.maxMembers}명</span>
              </div>
              <div className="mt-3 flex flex-wrap gap-2 text-xs">
                <span className="rounded-lg bg-blue-50 px-2 py-1 text-blue-700">최근 7일 체크인 {overview[crew.crewId]?.recentCheckins ?? "—"}건</span>
                <span className="rounded-lg bg-emerald-50 px-2 py-1 text-emerald-700">활동 회원 {overview[crew.crewId]?.activeMembers ?? "—"}명</span>
                <span className={`rounded-lg px-2 py-1 ${overview[crew.crewId]?.openReports ? "bg-rose-50 text-rose-700" : "bg-slate-50 text-slate-600"}`}>미처리 신고 {overview[crew.crewId]?.openReports ?? "—"}건</span>
              </div>
            </button>
          ))}
        </div>
      )}

      {selectedCrew && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40">
          <section className="flex h-full w-full max-w-md flex-col justify-between bg-white p-6 shadow-2xl" aria-label="크루 상세">
            <div>
              <div className="mb-6 flex items-center justify-between border-b border-slate-100 pb-4">
                <h2 className="text-lg font-bold">크루 상세</h2>
                <button onClick={() => setSelectedCrew(null)} aria-label="닫기" className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"><X size={20} /></button>
              </div>
              <h3 className="text-xl font-bold text-slate-900">{selectedCrew.name}</h3>
              <p className="mt-1 text-sm text-slate-500">#{selectedCrew.crewId} · {selectedCrew.crewType}</p>
              <p className="mt-5 text-sm text-slate-700">{selectedCrew.description || "설명이 없습니다."}</p>
              <dl className="mt-6 space-y-3 border-t border-slate-100 pt-4 text-sm">
                <div className="flex justify-between"><dt className="text-slate-400">주제</dt><dd>{selectedCrew.trackTheme || "—"}</dd></div>
                <div className="flex justify-between"><dt className="text-slate-400">공개 여부</dt><dd>{selectedCrew.isPublic ? "공개" : "비공개"}</dd></div>
                <div className="flex justify-between"><dt className="text-slate-400">참여 인원</dt><dd>{selectedCrew.currentMembersCount} / {selectedCrew.maxMembers}명</dd></div>
              </dl>
            </div>
            <div className="grid gap-2">
              <Link href={`/crews/${selectedCrew.crewId}`} className="flex items-center justify-center rounded-xl border border-slate-200 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50">참여·활동 기록 보기</Link>
              <button disabled={deleting} onClick={() => void handleDelete(selectedCrew)} className="flex items-center justify-center gap-2 rounded-xl bg-rose-600 py-3 text-sm font-bold text-white hover:bg-rose-700 disabled:opacity-60">
                <Trash2 size={16} />{deleting ? "삭제 중..." : "크루 삭제"}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
