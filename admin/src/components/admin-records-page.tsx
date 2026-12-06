"use client";

import { type FormEvent, useEffect, useState } from "react";
import { PageHeader } from "@/components/admin-shell";
import { archiveAdminRecord, createAdminRecord, fulfillAdminDeletionRequest, getAdminRecords, getAdminUserDataExport, updateAdminRecord, watchAdminRecordEvents, type AdminRecord } from "@/services/adminApi";
import { Archive, Download, Plus, Search, Trash2 } from "lucide-react";

export function AdminRecordsPage({ type, eyebrow, title, description, canCreate = true, readOnly = false, autoRefreshMs = 10000 }: {
  type: string; eyebrow: string; title: string; description: string; canCreate?: boolean; readOnly?: boolean; autoRefreshMs?: number;
}) {
  const [records, setRecords] = useState<AdminRecord[]>([]);
  const [search, setSearch] = useState("");
  const [newTitle, setNewTitle] = useState("");
  const [newContent, setNewContent] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let active = true;
    let currentController: AbortController | undefined;
    const load = () => {
      currentController?.abort();
      const controller = new AbortController();
      currentController = controller;
      getAdminRecords(type, search, controller.signal)
        .then((items) => {
          if (active && !controller.signal.aborted) {
            setRecords(items.filter((item) => item.status !== "ARCHIVED"));
            setError("");
          }
        })
        .catch((cause) => {
          if (active && !controller.signal.aborted) setError(cause instanceof Error ? cause.message : "데이터를 불러오지 못했습니다.");
        })
        .finally(() => {
          if (active && !controller.signal.aborted) setLoading(false);
        });
    };
    load();
    const eventController = new AbortController();
    void watchAdminRecordEvents(type, load, eventController.signal);
    const interval = autoRefreshMs ? window.setInterval(load, autoRefreshMs) : undefined;
    return () => { active = false; currentController?.abort(); eventController.abort(); if (interval) window.clearInterval(interval); };
  }, [autoRefreshMs, reloadToken, search, type]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!newTitle.trim()) return;
    setSaving(true);
    setError("");
    try {
      const saved = await createAdminRecord({
        type,
        title: newTitle.trim(),
        content: newContent.trim(),
        status: "OPEN",
      });
      setRecords((current) => [saved, ...current]);
      setNewTitle("");
      setNewContent("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "저장하지 못했습니다.");
    } finally {
      setSaving(false);
    }
  }

  async function changeStatus(record: AdminRecord, status: string) {
    try {
      const updated = await updateAdminRecord(record.id, { status });
      setRecords((current) => current.map((item) => item.id === updated.id ? updated : item));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "상태를 변경하지 못했습니다.");
    }
  }

  async function changeAssignee(record: AdminRecord, assignee: string) {
    if (assignee === (record.assignee ?? "")) return;
    try {
      const updated = await updateAdminRecord(record.id, { assignee });
      setRecords((current) => current.map((item) => item.id === updated.id ? updated : item));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "담당자를 저장하지 못했습니다.");
    }
  }

  async function archive(record: AdminRecord) {
    if (!window.confirm(`“${record.title}” 항목을 보관할까요?`)) return;
    try {
      await archiveAdminRecord(record.id);
      setRecords((current) => current.filter((item) => item.id !== record.id));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "보관하지 못했습니다.");
    }
  }

  async function exportUserData(record: AdminRecord) {
    if (!record.relatedId) {
      setError("요청에서 회원 ID를 확인할 수 없습니다.");
      return;
    }
    try {
      setError("");
      const data = await getAdminUserDataExport(record.relatedId);
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `checkinclub-user-${record.relatedId}-export.json`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      await changeStatus(record, "COMPLETED");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "데이터를 내보내지 못했습니다.");
    }
  }

  async function fulfillDeletion(record: AdminRecord) {
    if (!record.relatedId || !window.confirm(`회원 #${record.relatedId}의 계정을 영구 삭제할까요? 회원이 직접 접수한 요청인지 확인한 뒤 실행하세요.`)) return;
    const reason = window.prompt("탈퇴 처리 사유를 입력해 주세요.");
    if (!reason?.trim()) return;
    try {
      setError("");
      const updated = await fulfillAdminDeletionRequest(record.id, reason.trim());
      setRecords((current) => current.map((item) => item.id === updated.id ? updated : item));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "탈퇴 요청을 처리하지 못했습니다.");
    }
  }

  return (
    <div>
      <PageHeader eyebrow={eyebrow} title={title} description={description} />
      {error && <div role="alert" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700"><span>{error}</span><button type="button" onClick={() => { setLoading(true); setError(""); setReloadToken((value) => value + 1); }} className="rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold hover:bg-rose-100">다시 불러오기</button></div>}

      {canCreate && !readOnly && <form onSubmit={submit} className="mb-5 grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <input value={newTitle} onChange={(event) => setNewTitle(event.target.value)} required maxLength={250} placeholder="제목" className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-rose-400" />
        <textarea value={newContent} onChange={(event) => setNewContent(event.target.value)} rows={3} placeholder="내용 또는 처리 사유" className="resize-y rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-rose-400" />
        <div className="flex flex-wrap items-center gap-2">
          <button type="submit" disabled={saving} className="ml-auto inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white disabled:opacity-60"><Plus size={15} />{saving ? "저장 중..." : "백엔드에 저장"}</button>
        </div>
      </form>}

      <div className="mb-4 flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5">
        <Search size={16} className="text-slate-400" />
        <input value={search} onChange={(event) => { setLoading(true); setError(""); setSearch(event.target.value); }} placeholder="제목, 내용, 담당자로 검색" className="w-full bg-transparent text-sm outline-none" />
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="divide-y divide-slate-100">
          {loading ? <p className="p-8 text-center text-sm text-slate-400">불러오는 중...</p> : records.length ? records.map((record) => (
            <article key={record.id} className="flex flex-wrap items-start justify-between gap-4 p-4">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2"><h2 className="text-sm font-semibold text-slate-900">{record.title}</h2><span className="rounded-full bg-slate-100 px-2 py-1 text-[10px] font-bold text-slate-600">{record.status}</span><span className="text-[11px] text-slate-400">#{record.id}</span></div>
                {record.content && !["USER_ACTIVITY", "ADMIN_SESSION"].includes(record.recordType) && <p className="mt-2 whitespace-pre-wrap text-sm text-slate-600">{record.content}</p>}
                <p className="mt-2 text-[11px] text-slate-400">{record.actorName || "—"} · {record.createdAt ? new Date(record.createdAt).toLocaleString("ko-KR") : "시간 정보 없음"}{record.relatedId ? ` · 관련 ID ${record.relatedId}` : ""}</p>
              </div>
              {!readOnly && <div className="flex items-center gap-2">
                {record.recordType === "USER_DATA_REQUEST" && record.title.startsWith("EXPORT 요청") && <button type="button" onClick={() => void exportUserData(record)} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"><Download size={14} />JSON 내보내기</button>}
                {record.recordType === "USER_DATA_REQUEST" && record.title.startsWith("DELETE 요청 ·") && record.status !== "COMPLETED" && <button type="button" onClick={() => void fulfillDeletion(record)} className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50"><Trash2 size={14} />요청 계정 삭제</button>}
                {record.recordType === "REPORT" && <input aria-label={`${record.title} 담당자`} defaultValue={record.assignee ?? ""} onBlur={(event) => void changeAssignee(record, event.target.value.trim())} placeholder="담당자" className="w-28 rounded-lg border border-slate-200 px-2 py-1.5 text-xs" />}
                {record.recordType !== "ADMIN_AUDIT" && <select aria-label={`${record.title} 상태`} value={record.status} onChange={(event) => void changeStatus(record, event.target.value)} className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs"><option value={record.status}>{record.status}</option>{(record.recordType === "USER_DATA_REQUEST" ? ["OPEN", "IN_PROGRESS"] : ["OPEN", "IN_PROGRESS", "RESOLVED", "DRAFT", "PUBLISHED", "QUEUED", "COMPLETED"]).filter((value) => value !== record.status).map((value) => <option key={value} value={value}>{value}</option>)}</select>}
                {(record.recordType !== "USER_DATA_REQUEST" || record.status === "COMPLETED") && <button type="button" onClick={() => void archive(record)} title="보관" className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-slate-50"><Archive size={14} /></button>}
              </div>}
            </article>
          )) : <p className="p-8 text-center text-sm text-slate-400">{error ? "목록을 불러오지 못했습니다." : "저장된 데이터가 없습니다."}</p>}
        </div>
      </div>
    </div>
  );
}
