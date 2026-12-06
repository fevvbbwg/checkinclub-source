"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, Clock3, Search, ShieldCheck, Users } from "lucide-react";
import { PageHeader } from "@/components/admin-shell";
import { getAdminRecords, updateAdminRecord, watchAdminRecordEvents, type AdminRecord } from "@/services/adminApi";

const SLA_HOURS = 24;
const CLOSED_STATUSES = new Set(["RESOLVED", "COMPLETED", "CLOSED"]);

function ageInHours(createdAt: string | null) {
  if (!createdAt) return null;
  const timestamp = new Date(createdAt).getTime();
  if (!Number.isFinite(timestamp)) return null;
  return Math.max(0, (Date.now() - timestamp) / 3_600_000);
}

function formatAge(hours: number | null) {
  if (hours === null) return "시간 정보 없음";
  if (hours < 1) return `${Math.max(1, Math.floor(hours * 60))}분 경과`;
  if (hours < 48) return `${Math.floor(hours)}시간 경과`;
  return `${Math.floor(hours / 24)}일 ${Math.floor(hours % 24)}시간 경과`;
}

export function ReportSlaPage() {
  const [records, setRecords] = useState<AdminRecord[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<number | null>(null);
  const [error, setError] = useState("");

  const refresh = useCallback(async (signal?: AbortSignal) => {
    try {
      setError("");
      const items = await getAdminRecords("REPORT", "", signal);
      if (!signal?.aborted) setRecords(items.filter((item) => item.status !== "ARCHIVED"));
    } catch (cause) {
      if (!signal?.aborted) setError(cause instanceof Error ? cause.message : "신고 목록을 불러오지 못했습니다.");
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    let controller: AbortController | undefined;
    const load = () => {
      controller?.abort();
      controller = new AbortController();
      void refresh(controller.signal);
    };
    load();
    const activityController = new AbortController();
    void watchAdminRecordEvents("REPORT", load, activityController.signal);
    const interval = window.setInterval(load, 10000);
    return () => { controller?.abort(); activityController.abort(); window.clearInterval(interval); };
  }, [refresh]);

  const openRecords = useMemo(() => records.filter((record) => !CLOSED_STATUSES.has(record.status.toUpperCase())), [records]);
  const overdueCount = openRecords.filter((record) => {
    const age = ageInHours(record.createdAt);
    return age !== null && age >= SLA_HOURS;
  }).length;
  const assignedCount = openRecords.filter((record) => Boolean(record.assignee?.trim())).length;
  const filtered = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("ko-KR");
    return [...records]
      .filter((record) => !query || [record.title, record.content ?? "", record.assignee ?? "", record.status].some((value) => value.toLocaleLowerCase("ko-KR").includes(query)))
      .sort((a, b) => (ageInHours(b.createdAt) ?? -1) - (ageInHours(a.createdAt) ?? -1));
  }, [records, search]);

  async function change(record: AdminRecord, change: { status?: string; assignee?: string }) {
    setSavingId(record.id);
    setError("");
    try {
      const updated = await updateAdminRecord(record.id, change);
      setRecords((current) => current.map((item) => item.id === updated.id ? updated : item));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "신고 정보를 저장하지 못했습니다.");
    } finally {
      setSavingId(null);
    }
  }

  return (
    <div>
      <PageHeader eyebrow="REPORT SLA" title="신고 처리 현황" description="미처리 신고를 오래된 순서로 확인하고 담당자와 처리 상태를 관리합니다." />
      {error && <p role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}

      <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Metric icon={Clock3} label="미처리 신고" value={loading ? "—" : String(openRecords.length)} />
        <Metric icon={Users} label="담당 배정" value={loading ? "—" : String(assignedCount)} />
        <Metric icon={AlertTriangle} label={`24시간 초과`} value={loading ? "—" : String(overdueCount)} alert={overdueCount > 0} />
        <Metric icon={ShieldCheck} label="처리 완료" value={loading ? "—" : String(records.filter((record) => CLOSED_STATUSES.has(record.status.toUpperCase())).length)} />
      </div>

      <p className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-900">
        처리 기준은 신고 등록 후 24시간으로 표시합니다. 신고와 회원 요청을 함께 관리하려면 <a className="font-semibold underline" href="/inbox">통합 처리함</a>을 이용하세요.
      </p>

      <div className="mb-4 flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5">
        <Search size={16} className="text-slate-400" />
        <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="신고 내용, 담당자, 상태 검색" className="w-full bg-transparent text-sm outline-none" />
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="divide-y divide-slate-100">
          {loading ? <p className="p-8 text-center text-sm text-slate-400">불러오는 중...</p> : filtered.length ? filtered.map((record) => {
            const closed = CLOSED_STATUSES.has(record.status.toUpperCase());
            const age = ageInHours(record.createdAt);
            const overdue = !closed && age !== null && age >= SLA_HOURS;
            return (
              <article key={record.id} className="flex flex-col gap-4 p-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-sm font-semibold text-slate-900">{record.title}</h2>
                    <span className={`rounded-full px-2 py-1 text-[10px] font-bold ${closed ? "bg-emerald-50 text-emerald-700" : overdue ? "bg-rose-50 text-rose-700" : "bg-slate-100 text-slate-600"}`}>{record.status}</span>
                    {overdue && <span className="rounded-full bg-rose-600 px-2 py-1 text-[10px] font-bold text-white">SLA 초과</span>}
                    <span className="text-[11px] text-slate-400">#{record.id}</span>
                  </div>
                  {record.content && <p className="mt-2 whitespace-pre-wrap text-sm text-slate-600">{record.content}</p>}
                  <p className="mt-2 text-[11px] text-slate-400">{record.actorName || "—"} · {record.createdAt ? new Date(record.createdAt).toLocaleString("ko-KR") : "시간 정보 없음"} · {formatAge(age)}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input aria-label={`${record.title} 담당자`} key={`${record.id}-${record.assignee ?? ""}`} defaultValue={record.assignee ?? ""} onBlur={(event) => {
                    const assignee = event.currentTarget.value.trim();
                    if (assignee !== (record.assignee ?? "")) void change(record, { assignee });
                  }} placeholder="담당자 입력" disabled={savingId === record.id} className="w-32 rounded-lg border border-slate-200 px-2.5 py-2 text-xs disabled:opacity-50" />
                  <select aria-label={`${record.title} 처리 상태`} value={record.status} onChange={(event) => void change(record, { status: event.target.value })} disabled={savingId === record.id} className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs disabled:opacity-50">
                    {!new Set(["OPEN", "IN_PROGRESS", "RESOLVED", "COMPLETED"]).has(record.status) && <option value={record.status}>{record.status}</option>}
                    <option value="OPEN">접수</option>
                    <option value="IN_PROGRESS">검토 중</option>
                    <option value="RESOLVED">처리 완료</option>
                  </select>
                </div>
              </article>
            );
          }) : <div className="p-9 text-center">
            <p className="text-sm font-medium text-slate-700">{records.length ? "검색 조건에 맞는 신고가 없습니다." : "접수된 신고가 없습니다."}</p>
            {!records.length && <p className="mt-2 text-xs leading-5 text-slate-500">모바일 앱에서 신고를 접수하면 통합 처리함에 표시됩니다. <a className="font-semibold text-slate-800 underline" href="/inbox">통합 처리함으로 이동</a></p>}
          </div>}
        </div>
      </div>
    </div>
  );
}

function Metric({ icon: Icon, label, value, alert = false }: { icon: typeof Clock3; label: string; value: string; alert?: boolean }) {
  return <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
    <div className="flex items-center gap-2 text-xs font-medium text-slate-500"><Icon size={15} className={alert ? "text-rose-600" : "text-slate-400"} />{label}</div>
    <p className={`mt-3 text-2xl font-bold ${alert ? "text-rose-600" : "text-slate-900"}`}>{value}</p>
  </div>;
}
