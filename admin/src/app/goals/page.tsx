"use client";

import { type ReactNode, useEffect, useMemo, useState } from "react";
import { PageHeader } from "@/components/admin-shell";
import { getAdminGoals, watchAdminRecordEvents, type AdminGoal } from "@/services/adminApi";
import { Search, Target, Trophy } from "lucide-react";

export default function GoalsPage() {
  const [goals, setGoals] = useState<AdminGoal[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let active = true;
    let controller: AbortController | undefined;
    const load = () => {
      controller?.abort();
      controller = new AbortController();
      const requestController = controller;
      getAdminGoals(requestController.signal)
        .then((goals) => { if (active) { setGoals(goals); setError(""); } })
        .catch((cause) => { if (active && !requestController.signal.aborted) setError(cause instanceof Error ? cause.message : "목표 목록을 불러오지 못했습니다."); })
        .finally(() => { if (active) setLoading(false); });
    };
    load();
    const activityController = new AbortController();
    void watchAdminRecordEvents("USER_ACTIVITY", load, activityController.signal);
    const interval = window.setInterval(load, 10000);
    return () => { active = false; controller?.abort(); activityController.abort(); window.clearInterval(interval); };
  }, [reloadToken]);

  const filteredGoals = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return goals;
    return goals.filter((goal) => [goal.title, goal.goalType, goal.username, goal.nickname, String(goal.id)].some((value) => value?.toLowerCase().includes(query)));
  }, [goals, searchQuery]);

  const activeGoals = goals.filter((goal) => goal.status === "GOAL_ACTIVE" || goal.status === "ACTIVE").length;
  const avgCompletion = goals.length ? goals.reduce((sum, goal) => sum + Number(goal.completionRate || 0), 0) / goals.length : 0;

  return (
    <div>
      <PageHeader eyebrow="GOALS & RACE MONITORING" title="목표 달성 현황" description="백엔드 DB에 저장된 목표와 진행 현황입니다." />
      {error && <div role="alert" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-rose-50 p-3 text-sm text-rose-700"><span>{error}</span><button type="button" onClick={() => { setLoading(true); setError(""); setReloadToken((value) => value + 1); }} className="rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold hover:bg-rose-100">다시 불러오기</button></div>}

      <div className="mb-6 grid gap-4 sm:grid-cols-2">
        <Metric label="진행 중인 목표" value={loading || error ? "—" : `${activeGoals}개`} icon={<Trophy size={16} />} />
        <Metric label="평균 달성률" value={loading || error || !goals.length ? "—" : `${avgCompletion.toFixed(1)}%`} icon={<Target size={16} />} />
      </div>

      <div className="mb-5 flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5">
        <Search size={16} className="text-slate-400" />
        <input value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} placeholder="목표, 분류, 회원 검색" className="w-full bg-transparent text-sm outline-none" />
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full min-w-[760px] text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-500"><tr><th className="p-4">목표</th><th className="p-4">분류</th><th className="p-4">회원</th><th className="p-4">달성률</th><th className="p-4">기간</th><th className="p-4">상태</th></tr></thead>
          <tbody className="divide-y divide-slate-100 text-slate-700">
            {loading ? <tr><td colSpan={6} className="p-8 text-center text-slate-400">불러오는 중...</td></tr> : filteredGoals.length ? filteredGoals.map((goal) => (
              <tr key={goal.id}>
                <td className="p-4"><p className="font-semibold text-slate-900">{goal.title || "제목 없음"}</p><p className="mt-1 text-[11px] text-slate-400">#{goal.id}{goal.isAiGenerated ? " · AI 생성" : ""}</p></td>
                <td className="p-4">{goal.goalType}</td>
                <td className="p-4">{goal.nickname || goal.username}</td>
                <td className="p-4">{Number(goal.completionRate || 0).toFixed(1)}%</td>
                <td className="p-4">{goal.startDate || "—"} ~ {goal.targetDate || "—"}</td>
                <td className="p-4">{goal.status}</td>
              </tr>
            )) : <tr><td colSpan={6} className="p-8 text-center text-slate-400">{error ? "데이터를 불러오지 못했습니다." : "목표 데이터가 없습니다."}</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Metric({ label, value, icon }: { label: string; value: string; icon: ReactNode }) {
  return <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="mb-2 flex items-center justify-between text-slate-500"><span className="text-xs font-semibold">{label}</span>{icon}</div><p className="text-2xl font-bold text-slate-900">{value}</p></div>;
}
