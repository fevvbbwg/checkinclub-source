"use client";

import { type ReactNode, useEffect, useState } from "react";
import { PageHeader } from "@/components/admin-shell";
import { getAdminAiStatus, watchAdminRecordEvents, type AdminAiStatus } from "@/services/adminApi";
import { Brain, Zap } from "lucide-react";

export default function AiMonitoringPage() {
  const [status, setStatus] = useState<AdminAiStatus | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    let controller: AbortController | undefined;
    const load = () => {
      controller?.abort();
      controller = new AbortController();
      const requestController = controller;
      getAdminAiStatus(requestController.signal)
        .then((value) => { if (active) { setStatus(value); setError(""); } })
        .catch((cause) => { if (active && !requestController.signal.aborted) setError(cause instanceof Error ? cause.message : "AI 상태를 불러오지 못했습니다."); })
        .finally(() => { if (active) setLoading(false); });
    };
    load();
    const activityController = new AbortController();
    void watchAdminRecordEvents("USER_ACTIVITY", load, activityController.signal);
    const interval = window.setInterval(load, 10000);
    return () => { active = false; controller?.abort(); activityController.abort(); window.clearInterval(interval); };
  }, []);

  return (
    <div>
      <PageHeader eyebrow="AI STATUS" title="AI 모니터링" description="앱의 AI 사용 기록과 재설계 추천 처리 현황입니다." />
      {error && <p role="alert" className="mb-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <Metric label="최근 7일 기록된 AI 응답" value={loading ? "불러오는 중" : status ? `${status.recordedCalls7d}건` : "—"} icon={<Brain size={16} />} />
        <Metric label="최근 7일 이용 회원" value={loading ? "불러오는 중" : status ? `${status.activeUsers7d}명` : "—"} icon={<Zap size={16} />} />
        <Metric label="평균 응답 시간" value={loading ? "불러오는 중" : status?.averageLatencyMs7d == null ? "—" : `${status.averageLatencyMs7d}ms`} icon={<Zap size={16} />} />
        <Metric label="재설계 수락률" value={loading ? "불러오는 중" : status?.acceptanceRate == null ? "—" : `${status.acceptanceRate}%`} icon={<Brain size={16} />} />
        <Metric label="수락 / 거절" value={loading ? "불러오는 중" : status ? `${status.acceptedCount} / ${status.rejectedCount}` : "—"} icon={<Zap size={16} />} />
        <Metric label="처리 대기 추천" value={loading ? "불러오는 중" : status ? `${status.pendingCount}건` : "—"} icon={<Brain size={16} />} />
      </div>
      <p className="text-xs text-slate-500">AI 호출 실패는 현재 기록되지 않아 성공률로 표시하지 않습니다. 응답 건수와 시간은 저장된 AI 응답 기준입니다.</p>
    </div>
  );
}

function Metric({ label, value, icon }: { label: string; value: string; icon: ReactNode }) {
  return <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="mb-2 flex items-center justify-between text-slate-500"><span className="text-xs font-semibold">{label}</span>{icon}</div><p className="text-2xl font-bold text-slate-900">{value}</p></div>;
}
