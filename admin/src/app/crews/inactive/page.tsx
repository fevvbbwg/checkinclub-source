"use client";

import { useEffect, useMemo, useState } from "react";
import { PageHeader } from "@/components/admin-shell";
import { deleteAdminCrew, getAdminCrews, watchAdminRecordEvents, type AdminCrew } from "@/services/adminApi";
import { Search, Trash2 } from "lucide-react";

export default function InactiveCrewsPage() {
  const [crews, setCrews] = useState<AdminCrew[]>([]);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [removing, setRemoving] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    let controller: AbortController | undefined;
    const load = () => {
      controller?.abort();
      controller = new AbortController();
      const requestController = controller;
      getAdminCrews("", 0, 100, requestController.signal)
        .then((page) => { if (active) { setCrews(page.content); setError(""); } })
        .catch((cause) => { if (active && !requestController.signal.aborted) setError(cause instanceof Error ? cause.message : "크루 목록을 불러오지 못했습니다."); })
        .finally(() => { if (active) setLoading(false); });
    };
    load();
    const activityController = new AbortController();
    void watchAdminRecordEvents("USER_ACTIVITY", load, activityController.signal);
    const interval = window.setInterval(load, 10000);
    return () => { active = false; controller?.abort(); activityController.abort(); window.clearInterval(interval); };
  }, []);

  const inactive = useMemo(() => {
    const query = search.trim().toLowerCase();
    return crews.filter((crew) => ["COMPLETED", "CANCELED"].includes(crew.status) || crew.currentMembersCount === 0)
      .filter((crew) => !query || [crew.name, crew.description ?? "", crew.status].some((value) => value.toLowerCase().includes(query)));
  }, [crews, search]);

  async function remove(crew: AdminCrew) {
    if (!window.confirm(`“${crew.name}” 크루를 삭제할까요? 데이터가 영구 삭제됩니다.`)) return;
    setRemoving(crew.crewId); setError("");
    try { await deleteAdminCrew(crew.crewId); setCrews((current) => current.filter((item) => item.crewId !== crew.crewId)); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "크루를 삭제하지 못했습니다."); }
    finally { setRemoving(null); }
  }

  return <div>
    <PageHeader eyebrow="CREW MANAGEMENT" title="완료·취소·유휴 크루" description="실제 크루 상태와 회원 수를 기준으로 조회합니다." />
    {error && <p role="alert" className="mb-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
    <div className="mb-5 flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5"><Search size={16} className="text-slate-400" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="크루명 또는 상태 검색" className="w-full bg-transparent text-sm outline-none" /></div>
    <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm"><table className="w-full min-w-[700px] text-left text-xs">
      <thead className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-500"><tr><th className="p-4">크루</th><th className="p-4">회원 수</th><th className="p-4">상태</th><th className="p-4">종료일</th><th className="p-4 text-right">관리</th></tr></thead>
      <tbody className="divide-y divide-slate-100 text-slate-700">{loading ? <tr><td colSpan={5} className="p-8 text-center text-slate-400">불러오는 중...</td></tr> : inactive.length ? inactive.map((crew) => <tr key={crew.crewId}><td className="p-4 font-semibold">{crew.name}</td><td className="p-4">{crew.currentMembersCount}명</td><td className="p-4">{crew.status}</td><td className="p-4">{crew.endDate || "—"}</td><td className="p-4 text-right"><button disabled={removing === crew.crewId} onClick={() => void remove(crew)} className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-3 py-1.5 font-semibold text-rose-600 disabled:opacity-50"><Trash2 size={13} />{removing === crew.crewId ? "삭제 중" : "삭제"}</button></td></tr>) : <tr><td colSpan={5} className="p-8 text-center text-slate-400">완료·취소·유휴 상태의 크루가 없습니다.</td></tr>}</tbody>
    </table></div>
  </div>;
}
