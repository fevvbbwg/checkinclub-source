"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Archive, ArrowUpRight, Check, Clock3, Download, FileText, Flag, Search, Trash2, Users } from "lucide-react";
import { PageHeader } from "@/components/admin-shell";
import { archiveAdminRecord, deleteAdminCheckin, fulfillAdminDeletionRequest, getAdminRecords, getAdminUserDataExport, updateAdminRecord, updateAdminUserStatus, watchAdminRecordEvents, type AdminRecord } from "@/services/adminApi";

type Filter = "ALL" | "OPEN" | "REPORT" | "USER_DATA_REQUEST" | "USER_FEEDBACK" | "COMPLETED";

const CLOSED = new Set(["RESOLVED", "COMPLETED", "FULFILLED", "CLOSED", "ARCHIVED", "DONE"]);

function statusLabel(status: string) {
  if (["OPEN", "PENDING"].includes(status)) return "접수";
  if (["IN_PROGRESS", "REVIEWING"].includes(status)) return "확인 중";
  if (["RESOLVED", "COMPLETED", "FULFILLED", "CLOSED", "DONE"].includes(status)) return "조치 완료";
  if (status === "ARCHIVED") return "보관";
  return status;
}

function requestLabel(record: AdminRecord) {
  if (record.recordType === "REPORT") return "신고";
  if (record.recordType === "USER_FEEDBACK") return "앱 의견";
  if (record.title.startsWith("DELETE 요청")) return "탈퇴 요청";
  if (record.title.startsWith("EXPORT 요청")) return "데이터 요청";
  return "회원 요청";
}

function recordTarget(record: AdminRecord) {
  if (record.recordType === "USER_DATA_REQUEST" || record.recordType === "USER_FEEDBACK") {
    return record.relatedId == null ? null : { href: `/users/${record.relatedId}`, label: "회원 상세" };
  }
  if (record.recordType !== "REPORT") return null;
  const match = record.title.match(/\b(USER|CHECKIN|CREW|GOAL)\s*#(\d+)/i);
  if (!match) return null;
  const kind = match[1].toUpperCase();
  const id = match[2];
  const href = kind === "USER" ? `/users/${id}` : kind === "CHECKIN" ? `/checkins/${id}` : kind === "CREW" ? `/crews/${id}` : "/goals";
  const label = kind === "USER" ? "회원 상세" : kind === "CHECKIN" ? "체크인 상세" : kind === "CREW" ? "크루 상세" : "목표 관리";
  return { href, label };
}

function recordAge(record: AdminRecord, now: number) {
  if (!record.createdAt) return "시간 정보 없음";
  if (!now) return "시간 확인 중";
  const hours = Math.max(0, (now - new Date(record.createdAt).getTime()) / 3_600_000);
  if (hours < 1) return `${Math.max(1, Math.floor(hours * 60))}분 전`;
  if (hours < 48) return `${Math.floor(hours)}시간 전`;
  return `${Math.floor(hours / 24)}일 전`;
}

function appendActionNote(record: AdminRecord, note: string) {
  const timestamp = new Date().toLocaleString("ko-KR");
  return `${record.content?.trim() ? `${record.content.trim()}\n\n` : ""}[관리자 처리 기록 · ${timestamp}]\n${note.trim()}`;
}

export function AdminInboxPage() {
  const [records, setRecords] = useState<AdminRecord[]>([]);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("ALL");
  const [draftStatuses, setDraftStatuses] = useState<Record<number, string>>({});
  const [draftAssignees, setDraftAssignees] = useState<Record<number, string>>({});
  const [notes, setNotes] = useState<Record<number, string>>({});
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [reloadToken, setReloadToken] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);

  useEffect(() => {
    const updateTime = () => setCurrentTime(Date.now());
    updateTime();
    const interval = window.setInterval(updateTime, 60_000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    let active = true;
    let request: AbortController | undefined;
    const load = () => {
      request?.abort();
      request = new AbortController();
      const signal = request.signal;
      Promise.all([
        getAdminRecords("REPORT", "", signal),
        getAdminRecords("USER_DATA_REQUEST", "", signal),
        getAdminRecords("USER_FEEDBACK", "", signal),
      ]).then(([reports, requests, feedback]) => {
        if (!active || signal.aborted) return;
        setRecords([...reports, ...requests, ...feedback].filter((record) => record.status !== "ARCHIVED"));
        setError("");
      }).catch((cause) => {
        if (active && !signal.aborted) setError(cause instanceof Error ? cause.message : "처리함을 불러오지 못했습니다.");
      }).finally(() => { if (active && !signal.aborted) setLoading(false); });
    };
    load();
    const eventController = new AbortController();
    void watchAdminRecordEvents("ALL", load, eventController.signal);
    const interval = window.setInterval(load, 10000);
    return () => { active = false; request?.abort(); eventController.abort(); window.clearInterval(interval); };
  }, [reloadToken]);

  const pending = useMemo(() => records.filter((record) => !CLOSED.has(record.status.toUpperCase())), [records]);
  const overdue = pending.filter((record) => record.createdAt && currentTime - new Date(record.createdAt).getTime() >= 24 * 60 * 60 * 1000).length;
  const visibleRecords = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("ko-KR");
    return records.filter((record) => {
      const matchesFilter = filter === "ALL"
        || (filter === "OPEN" && !CLOSED.has(record.status.toUpperCase()))
        || (filter === "COMPLETED" && CLOSED.has(record.status.toUpperCase()))
        || record.recordType === filter;
      const matchesSearch = !query || [record.title, record.content ?? "", record.actorName ?? "", record.assignee ?? "", String(record.relatedId ?? "")]
        .some((value) => value.toLocaleLowerCase("ko-KR").includes(query));
      return matchesFilter && matchesSearch;
    }).sort((a, b) => new Date(a.createdAt ?? 0).getTime() - new Date(b.createdAt ?? 0).getTime());
  }, [filter, records, search]);

  async function saveRecord(record: AdminRecord, extra?: { status?: string; note?: string }) {
    const note = (extra?.note ?? notes[record.id] ?? "").trim();
    if (!note) { setError("조치 내용을 입력해 처리 기록을 남겨주세요."); return null; }
    setSavingId(record.id);
    setError("");
    try {
      const status = extra?.status ?? draftStatuses[record.id] ?? record.status;
      const assignee = draftAssignees[record.id] ?? record.assignee ?? "";
      const updated = await updateAdminRecord(record.id, {
        status,
        assignee,
        content: appendActionNote(record, `담당자: ${assignee || "미배정"}\n상태: ${statusLabel(status)}\n처리 내용: ${note}`),
      });
      setRecords((current) => current.map((item) => item.id === updated.id ? updated : item));
      setNotes((current) => ({ ...current, [record.id]: "" }));
      setDraftStatuses((current) => ({ ...current, [record.id]: updated.status }));
      setDraftAssignees((current) => ({ ...current, [record.id]: updated.assignee ?? "" }));
      return updated;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "처리 기록을 저장하지 못했습니다.");
      return null;
    } finally { setSavingId(null); }
  }

  async function exportData(record: AdminRecord) {
    if (!record.relatedId) { setError("요청에서 회원 ID를 확인할 수 없습니다."); return; }
    const note = (notes[record.id] ?? "").trim();
    if (!note) { setError("내보내기 사유를 입력해 처리 기록을 남겨주세요."); return; }
    setSavingId(record.id); setError("");
    try {
      const data = await getAdminUserDataExport(record.relatedId);
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url; link.download = `checkinclub-user-${record.relatedId}-export.json`; link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      await saveRecord(record, { status: "COMPLETED", note: `데이터 내보내기 완료 · ${note}` });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "데이터를 내보내지 못했습니다.");
      setSavingId(null);
    }
  }

  async function fulfillDeletion(record: AdminRecord) {
    const note = (notes[record.id] ?? "").trim();
    if (!record.relatedId) { setError("요청에서 회원 ID를 확인할 수 없습니다."); return; }
    if (!note) { setError("탈퇴 처리 사유를 입력해주세요."); return; }
    if (!window.confirm(`회원 #${record.relatedId}의 계정을 영구 삭제할까요? 이 작업은 되돌릴 수 없습니다.`)) return;
    setSavingId(record.id); setError("");
    try {
      const noted = await updateAdminRecord(record.id, {
        status: "IN_PROGRESS",
        assignee: draftAssignees[record.id] ?? record.assignee ?? "",
        content: appendActionNote(record, `탈퇴 처리 사유: ${note}`),
      });
      const updated = await fulfillAdminDeletionRequest(record.id, note);
      setRecords((current) => current.map((item) => item.id === updated.id ? updated : item));
      setNotes((current) => ({ ...current, [record.id]: "" }));
      setDraftStatuses((current) => ({ ...current, [record.id]: updated.status }));
      setDraftAssignees((current) => ({ ...current, [record.id]: updated.assignee ?? noted.assignee ?? "" }));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "탈퇴 요청을 처리하지 못했습니다.");
      setReloadToken((value) => value + 1);
    } finally { setSavingId(null); }
  }

  async function removeReportedCheckin(record: AdminRecord) {
    const target = record.title.match(/CHECKIN\s*#(\d+)/i);
    const note = (notes[record.id] ?? "").trim();
    if (!target) { setError("체크인 신고 대상 ID를 제목에서 확인할 수 없습니다."); return; }
    if (!note) { setError("게시물 조치 사유를 입력해주세요."); return; }
    if (!window.confirm(`체크인 #${target[1]}을 삭제할까요? 사유가 조치 기록에 남습니다.`)) return;
    setSavingId(record.id); setError("");
    try {
      const started = await updateAdminRecord(record.id, {
        status: "IN_PROGRESS",
        assignee: draftAssignees[record.id] ?? record.assignee ?? "",
        content: appendActionNote(record, `게시물 조치 시작 · 체크인 #${target[1]} · 사유: ${note}`),
      });
      setRecords((current) => current.map((item) => item.id === started.id ? started : item));
      await deleteAdminCheckin(Number(target[1]), note);
      const updated = await updateAdminRecord(record.id, {
        status: "RESOLVED",
        assignee: draftAssignees[record.id] ?? record.assignee ?? "",
        content: appendActionNote(started, `체크인 #${target[1]} 삭제 완료 · 사유: ${note}`),
      });
      setRecords((current) => current.map((item) => item.id === updated.id ? updated : item));
      setNotes((current) => ({ ...current, [record.id]: "" }));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "신고 대상 게시물을 처리하지 못했습니다.");
      setReloadToken((value) => value + 1);
    } finally { setSavingId(null); }
  }

  async function suspendReportedUser(record: AdminRecord) {
    const target = record.title.match(/USER\s*#(\d+)/i);
    const note = (notes[record.id] ?? "").trim();
    if (!target) { setError("회원 신고 대상 ID를 제목에서 확인할 수 없습니다."); return; }
    if (!note) { setError("회원 조치 사유를 입력해주세요."); return; }
    if (!window.confirm(`회원 #${target[1]}을 정지할까요? 사유가 조치 기록에 남습니다.`)) return;
    setSavingId(record.id); setError("");
    try {
      const started = await updateAdminRecord(record.id, {
        status: "IN_PROGRESS",
        assignee: draftAssignees[record.id] ?? record.assignee ?? "",
        content: appendActionNote(record, `회원 조치 시작 · 회원 #${target[1]} · 사유: ${note}`),
      });
      setRecords((current) => current.map((item) => item.id === started.id ? started : item));
      await updateAdminUserStatus(Number(target[1]), "SUSPENDED", note);
      const updated = await updateAdminRecord(record.id, {
        status: "RESOLVED",
        assignee: draftAssignees[record.id] ?? record.assignee ?? "",
        content: appendActionNote(started, `회원 #${target[1]} 정지 완료 · 사유: ${note}`),
      });
      setRecords((current) => current.map((item) => item.id === updated.id ? updated : item));
      setNotes((current) => ({ ...current, [record.id]: "" }));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "회원 신고 조치를 완료하지 못했습니다.");
      setReloadToken((value) => value + 1);
    } finally { setSavingId(null); }
  }

  async function archiveRecord(record: AdminRecord) {
    if (!window.confirm("이 처리 건을 보관할까요? 감사 로그는 유지됩니다.")) return;
    setSavingId(record.id); setError("");
    try {
      await archiveAdminRecord(record.id);
      setRecords((current) => current.filter((item) => item.id !== record.id));
    } catch (cause) { setError(cause instanceof Error ? cause.message : "처리 건을 보관하지 못했습니다."); }
    finally { setSavingId(null); }
  }

  const tabs: { id: Filter; label: string; count: number }[] = [
    { id: "ALL", label: "전체", count: records.length },
    { id: "OPEN", label: "처리 대기", count: pending.length },
    { id: "REPORT", label: "신고", count: records.filter((record) => record.recordType === "REPORT").length },
    { id: "USER_DATA_REQUEST", label: "회원 요청", count: records.filter((record) => record.recordType === "USER_DATA_REQUEST").length },
    { id: "USER_FEEDBACK", label: "앱 의견", count: records.filter((record) => record.recordType === "USER_FEEDBACK").length },
    { id: "COMPLETED", label: "완료", count: records.filter((record) => CLOSED.has(record.status.toUpperCase())).length },
  ];

  return <div className="space-y-5">
    <PageHeader eyebrow="운영 처리" title="통합 처리함" description="신고·회원 요청·앱 의견을 한곳에서 확인하고, 담당자·조치 사유·처리 결과를 기록합니다." />
    {error && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700"><span>{error}</span><button type="button" onClick={() => { setLoading(true); setError(""); setReloadToken((value) => value + 1); }} className="rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold">다시 불러오기</button></div>}

    <section aria-label="처리 현황" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
      <Metric icon={FileText} label="처리 대기" value={loading ? "—" : String(pending.length)} />
      <Metric icon={Flag} label="미처리 신고" value={loading ? "—" : String(pending.filter((item) => item.recordType === "REPORT").length)} />
      <Metric icon={Users} label="회원 요청" value={loading ? "—" : String(pending.filter((item) => item.recordType === "USER_DATA_REQUEST").length)} />
      <Metric icon={FileText} label="앱 의견" value={loading ? "—" : String(pending.filter((item) => item.recordType === "USER_FEEDBACK").length)} />
      <Metric icon={Clock3} label="24시간 초과" value={loading ? "—" : String(overdue)} alert={overdue > 0} />
    </section>

    <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm" role="tablist" aria-label="처리함 필터">
      {tabs.map((tab) => <button key={tab.id} type="button" role="tab" aria-selected={filter === tab.id} onClick={() => setFilter(tab.id)} className={`rounded-xl px-3 py-2 text-xs font-semibold ${filter === tab.id ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"}`}>{tab.label}<span className={`ml-1.5 ${filter === tab.id ? "text-white/70" : "text-slate-400"}`}>{tab.count}</span></button>)}
      <label className="ml-auto flex min-w-48 flex-1 items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 sm:max-w-xs"><Search size={15} className="text-slate-400"/><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="내용, 회원, 담당자 검색" className="w-full bg-transparent text-xs outline-none"/></label>
    </div>

    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm" aria-label="처리 항목 목록">
      {loading ? <p className="p-8 text-center text-sm text-slate-400">처리 항목을 불러오는 중...</p> : visibleRecords.length ? <div className="divide-y divide-slate-100">
        {visibleRecords.map((record) => {
          const label = requestLabel(record);
          const status = draftStatuses[record.id] ?? record.status;
          const assignee = draftAssignees[record.id] ?? record.assignee ?? "";
          const isDeletion = record.recordType === "USER_DATA_REQUEST" && record.title.startsWith("DELETE 요청 ·") && !CLOSED.has(record.status.toUpperCase());
          const isExport = record.recordType === "USER_DATA_REQUEST" && record.title.startsWith("EXPORT 요청") && !CLOSED.has(record.status.toUpperCase());
          const isCheckinReport = record.recordType === "REPORT" && /CHECKIN\s*#\d+/i.test(record.title);
          const isUserReport = record.recordType === "REPORT" && /USER\s*#\d+/i.test(record.title);
          const target = recordTarget(record);
          const isClosed = CLOSED.has(record.status.toUpperCase());
          return <article key={`${record.recordType}-${record.id}`} className="p-4 sm:p-5">
            <div className="flex flex-wrap items-start gap-3">
              <span className={`mt-0.5 inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold ${record.recordType === "REPORT" ? "bg-rose-50 text-rose-700" : record.recordType === "USER_FEEDBACK" ? "bg-blue-50 text-blue-700" : "bg-amber-50 text-amber-800"}`}>{record.recordType === "REPORT" ? <Flag size={12}/> : record.recordType === "USER_FEEDBACK" ? <FileText size={12}/> : <Users size={12}/>} {label}</span>
              <div className="min-w-0 flex-1">
                <h2 className="text-sm font-bold text-slate-900">{record.title}</h2>
                <p className="mt-1 text-xs text-slate-500">접수자 {record.actorName || "—"}{record.relatedId != null ? ` · 대상 #${record.relatedId}` : ""} · {record.createdAt ? new Date(record.createdAt).toLocaleString("ko-KR") : "시간 정보 없음"} · {recordAge(record, currentTime)}</p>
                {record.content && <details className="mt-2"><summary className="w-fit cursor-pointer text-xs font-semibold text-slate-600">내용 및 처리 기록 보기</summary><p className="mt-2 whitespace-pre-wrap rounded-lg bg-slate-50 p-3 text-xs leading-5 text-slate-600">{record.content}</p></details>}
                {target && <Link href={target.href} className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-rose-600">{target.label}<ArrowUpRight size={13}/></Link>}
              </div>
              <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${isClosed ? "bg-emerald-50 text-emerald-700" : status === "IN_PROGRESS" ? "bg-blue-50 text-blue-700" : "bg-slate-100 text-slate-600"}`}>{statusLabel(record.status)}</span>
            </div>

            {!isClosed && <div className="mt-4 grid gap-2 border-t border-slate-100 pt-4 sm:grid-cols-[minmax(140px,0.7fr)_minmax(130px,0.7fr)_minmax(220px,1.6fr)_auto] sm:items-end">
              <label className="text-[11px] font-semibold text-slate-500">담당자<input value={assignee} onChange={(event) => setDraftAssignees((current) => ({ ...current, [record.id]: event.target.value }))} placeholder="담당자 이름" className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-2 text-xs text-slate-800 outline-none focus:border-rose-400"/></label>
              <label className="text-[11px] font-semibold text-slate-500">상태<select value={status} onChange={(event) => setDraftStatuses((current) => ({ ...current, [record.id]: event.target.value }))} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-800"><option value="OPEN">접수</option><option value="IN_PROGRESS">확인 중</option>{record.recordType === "REPORT" ? <option value="RESOLVED">조치 완료</option> : <option value="COMPLETED">처리 완료</option>}</select></label>
              <label className="text-[11px] font-semibold text-slate-500">처리 내용·사유<input value={notes[record.id] ?? ""} onChange={(event) => setNotes((current) => ({ ...current, [record.id]: event.target.value }))} placeholder="확인 내용과 조치 사유를 입력하세요" className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-2 text-xs text-slate-800 outline-none focus:border-rose-400"/></label>
              <div className="flex flex-wrap gap-2 sm:justify-end">
                {isCheckinReport && <button type="button" disabled={savingId === record.id} onClick={() => void removeReportedCheckin(record)} className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"><Trash2 size={13}/>게시물 삭제</button>}
                {isUserReport && <button type="button" disabled={savingId === record.id} onClick={() => void suspendReportedUser(record)} className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"><Users size={13}/>회원 정지</button>}
                {isExport && <button type="button" disabled={savingId === record.id} onClick={() => void exportData(record)} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"><Download size={13}/>내보내기</button>}
                {isDeletion && <button type="button" disabled={savingId === record.id} onClick={() => void fulfillDeletion(record)} className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"><Trash2 size={13}/>탈퇴 처리</button>}
                <button type="button" disabled={savingId === record.id} onClick={() => void saveRecord(record)} className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-2 text-xs font-bold text-white hover:bg-slate-700 disabled:opacity-50"><Check size={13}/>{savingId === record.id ? "저장 중" : "기록 저장"}</button>
              </div>
            </div>}
            {isClosed && <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3"><span className="text-xs text-slate-500">담당자 {record.assignee || "미배정"} · {record.actorName || "관리자"} 처리</span><button type="button" disabled={savingId === record.id} onClick={() => void archiveRecord(record)} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50"><Archive size={13}/>보관</button></div>}
          </article>;
        })}
      </div> : <p className="p-9 text-center text-sm text-slate-500">{error ? "처리 항목을 불러오지 못했습니다." : "조건에 맞는 처리 항목이 없습니다."}</p>}
    </section>
  </div>;
}

function Metric({ icon: Icon, label, value, alert = false }: { icon: typeof Clock3; label: string; value: string; alert?: boolean }) {
  return <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><div className="flex items-center gap-2 text-xs font-medium text-slate-500"><Icon size={15} className={alert ? "text-rose-600" : "text-slate-400"}/>{label}</div><p className={`mt-3 text-2xl font-bold ${alert ? "text-rose-600" : "text-slate-900"}`}>{value}</p></div>;
}
