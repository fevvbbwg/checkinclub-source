"use client";

import { type ReactNode, useCallback, useEffect, useState } from "react";
import { PageHeader } from "@/components/admin-shell";
import { getAdminSystemErrors, getAdminSystemStatus, watchAdminRecordEvents, type AdminRecord, type AdminSystemStatus } from "@/services/adminApi";
import { AlertTriangle, Cpu, RefreshCw, Server } from "lucide-react";

export default function SystemStatusPage() {
  const [status, setStatus] = useState<AdminSystemStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [recentErrors, setRecentErrors] = useState<AdminRecord[]>([]);

  const refresh = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError("");
    try {
      const [systemResult, errorsResult] = await Promise.allSettled([getAdminSystemStatus(signal), getAdminSystemErrors(signal)]);
      if (signal?.aborted) return;
      if (systemResult.status === "fulfilled") setStatus(systemResult.value);
      else throw systemResult.reason;
      setRecentErrors(errorsResult.status === "fulfilled" ? errorsResult.value : []);
      if (errorsResult.status === "rejected") setError("시스템 상태는 확인했지만 오류 기록은 불러오지 못했습니다.");
    } catch (cause) {
      if (!signal?.aborted) setError(cause instanceof Error ? cause.message : "시스템 상태를 불러오지 못했습니다.");
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    let controller: AbortController | undefined;
    const load = () => {
      controller?.abort();
      controller = new AbortController();
      const request = controller;
      Promise.allSettled([getAdminSystemStatus(request.signal), getAdminSystemErrors(request.signal)])
        .then(([statusResult, errorsResult]) => {
          if (!active || request.signal.aborted) return;
          if (statusResult.status === "rejected") throw statusResult.reason;
          setStatus(statusResult.value);
          setRecentErrors(errorsResult.status === "fulfilled" ? errorsResult.value : []);
          setError(errorsResult.status === "rejected" ? "시스템 상태는 확인했지만 오류 기록은 불러오지 못했습니다." : "");
        })
        .catch((cause) => {
          if (active && !request.signal.aborted) setError(cause instanceof Error ? cause.message : "시스템 상태를 불러오지 못했습니다.");
        })
        .finally(() => { if (active && !request.signal.aborted) setLoading(false); });
    };
    load();
    const events = new AbortController();
    void watchAdminRecordEvents("ALL", load, events.signal);
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") load();
    }, 5000);
    return () => { active = false; controller?.abort(); events.abort(); window.clearInterval(interval); };
  }, []);

  return (
    <div>
      <PageHeader
        eyebrow="SYSTEM STATUS"
        title="시스템 상태"
        description="서버 자원, 데이터베이스 연결, 최근에 기록된 서버 예외를 확인합니다."
        action={<button onClick={() => void refresh()} disabled={loading} className="flex items-center gap-2 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-60"><RefreshCw size={15} />새로고침</button>}
      />
      {error && <p role="alert" className="mb-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}

      <div className="mb-6 grid gap-4 sm:grid-cols-4">
        <MetricCard label="CPU 사용률" value={status?.cpuUsage == null ? "측정 불가" : `${status.cpuUsage}%`} icon={<Cpu size={16} />} />
        <MetricCard label="메모리 사용률" value={status?.memoryUsage == null ? "측정 불가" : `${status.memoryUsage}%`} icon={<Server size={16} />} />
        <MetricCard label="데이터베이스" value={status?.databaseStatus === "UP" ? "연결 정상" : status?.databaseStatus === "DOWN" ? "연결 오류" : "확인 중"} icon={<Server size={16} />} />
        <MetricCard label="가동 시간" value={status?.uptime ?? "—"} icon={<RefreshCw size={16} />} />
      </div>

      {(status?.databaseStatus === "DOWN" || (status?.cpuUsage ?? 0) > 80 || (status?.memoryUsage ?? 0) > 85) && <div role="alert" className="mb-5 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm font-semibold text-amber-900"><AlertTriangle size={17}/>임계치 초과 또는 연결 장애가 감지되었습니다. 서버와 데이터베이스 상태를 확인하세요.</div>}

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center justify-between"><h2 className="text-sm font-bold text-slate-900">최근 서버 오류</h2><span className="text-xs text-slate-500">최대 30건 · {recentErrors.filter((item) => item.status === "OPEN").length}건 미확인</span></div>
        {recentErrors.length ? <div className="divide-y divide-slate-100">{recentErrors.map((item) => <article key={item.id} className="flex flex-wrap items-start gap-2 py-3 first:pt-0 last:pb-0"><div className="min-w-0 flex-1"><div className="flex items-center gap-2"><span className="text-sm font-semibold text-slate-800">{item.title}</span><span className="rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700">{item.status}</span></div><p className="mt-1 text-xs text-slate-500">{item.content}</p>{item.metadata && <p className="mt-1 break-all font-mono text-[10px] text-slate-400">{item.metadata}</p>}</div><time className="text-xs text-slate-400">{item.createdAt ? new Date(item.createdAt).toLocaleString("ko-KR") : "시간 정보 없음"}</time></article>)}</div> : <p className="py-8 text-center text-sm text-slate-400">기록된 서버 오류가 없습니다.</p>}
      </section>

    </div>
  );
}

function MetricCard({ label, value, icon }: { label: string; value: string; icon: ReactNode }) {
  return <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="mb-2 flex items-center justify-between text-slate-500"><span className="text-xs font-semibold">{label}</span>{icon}</div><p className="text-2xl font-bold text-slate-900">{value}</p></div>;
}
