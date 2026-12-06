"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Save } from "lucide-react";
import Link from "next/link";
import { PageHeader } from "@/components/admin-shell";
import { createAdminRecord, getAdminPushReadiness, getAdminRecords, updateAdminRecord, watchAdminRecordEvents, type AdminPushReadiness, type AdminRecord } from "@/services/adminApi";

const RULE_METADATA = '{"rule":"CREW_CHECKIN"}';
const DEFAULT_TITLE = "크루원이 체크인했어요";
const DEFAULT_BODY = "{nickname}님이 오늘 레이스에 완주했어요";

export default function PushRulesPage() {
  const [rule, setRule] = useState<AdminRecord | null>(null);
  const [title, setTitle] = useState(DEFAULT_TITLE);
  const [body, setBody] = useState(DEFAULT_BODY);
  const [enabled, setEnabled] = useState(true);
  const [readiness, setReadiness] = useState<AdminPushReadiness | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const dirty = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    const load = () => Promise.allSettled([getAdminRecords("PUSH_RULE", "", controller.signal), getAdminPushReadiness(controller.signal)])
      .then(([recordsResult, statusResult]) => {
        if (controller.signal.aborted) return;
        if (statusResult.status === "fulfilled") setReadiness(statusResult.value);
        if (recordsResult.status === "rejected") throw recordsResult.reason;
        if (dirty.current) return;
        const savedRule = recordsResult.value.filter((item) => {
          try { return item.status !== "ARCHIVED" && JSON.parse(item.metadata ?? "{}").rule === "CREW_CHECKIN"; }
          catch { return false; }
        })
          .sort((a, b) => new Date(b.updatedAt ?? b.createdAt ?? 0).getTime() - new Date(a.updatedAt ?? a.createdAt ?? 0).getTime())[0] ?? null;
        setRule(savedRule);
        setError(statusResult.status === "rejected" ? "자동 안내 규칙은 조회했지만 OS 푸시 상태를 확인하지 못했습니다." : "");
        if (savedRule) {
          setTitle(savedRule.title);
          setBody(savedRule.content ?? "");
          setEnabled(savedRule.status === "ENABLED");
        }
      })
      .catch((cause) => { if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "자동 안내 설정을 불러오지 못했습니다."); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    void load();
    void watchAdminRecordEvents("ALL", () => { void load(); }, controller.signal);
    return () => controller.abort();
  }, []);

  async function save() {
    if (!title.trim() || !body.trim()) { setError("알림 제목과 내용을 입력하세요."); return; }
    setSaving(true); setError(""); setMessage("");
    try {
      const values = { title: title.trim(), content: body.trim(), status: enabled ? "ENABLED" : "DISABLED", priority: "NORMAL", metadata: RULE_METADATA };
      const saved = rule ? await updateAdminRecord(rule.id, values) : await createAdminRecord({ type: "PUSH_RULE", ...values });
      setRule(saved);
      dirty.current = false;
      setMessage("체크인 자동 안내 규칙을 저장했습니다.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "규칙을 저장하지 못했습니다."); }
    finally { setSaving(false); }
  }

  return <div className="space-y-5">
    <Link href="/push" className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-900"><ArrowLeft size={14}/>푸시 운영으로</Link>
    <PageHeader eyebrow="AUTOMATIC PUSH RULES" title="체크인 자동 안내" description="크루 체크인이 발생하면 크루원에게 보낼 안내 문구와 사용 여부를 관리합니다." />
    {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
    {message && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">{message}</p>}
    <section className={`rounded-2xl border p-4 ${readiness?.ready ? "border-emerald-200 bg-emerald-50" : "border-amber-200 bg-amber-50"}`}>
      <p className="text-sm font-bold text-slate-900">OS 푸시 {readiness?.ready ? "사용 가능" : "비활성"}</p>
      <p className="mt-1 text-xs text-slate-700">{readiness?.message ?? "푸시 상태를 확인하는 중..."} 자동 안내 규칙은 저장되며, OS 푸시는 서버 준비 상태가 완료된 뒤에만 발송됩니다.</p>
    </section>
    <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between gap-4"><div><h2 className="text-sm font-bold text-slate-900">크루 체크인 안내</h2><p className="mt-1 text-xs text-slate-500">체크인한 본인을 제외한 해당 크루원에게 안내합니다.</p></div><label className="flex items-center gap-2 text-xs font-semibold text-slate-700"><input type="checkbox" checked={enabled} onChange={(event) => (dirty.current = true, setEnabled(event.target.checked))} disabled={loading} />사용</label></div>
      <label className="block text-xs font-semibold text-slate-600">푸시 제목<input value={title} maxLength={100} onChange={(event) => (dirty.current = true, setTitle(event.target.value))} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm" /></label>
      <label className="block text-xs font-semibold text-slate-600">푸시 내용<textarea value={body} maxLength={500} rows={3} onChange={(event) => (dirty.current = true, setBody(event.target.value))} className="mt-1 w-full resize-y rounded-xl border border-slate-200 px-3 py-2.5 text-sm" /></label>
      <p className="text-[11px] text-slate-500">사용 가능한 값: <code>{"{nickname}"}</code> 체크인 회원 이름, <code>{"{crewName}"}</code> 크루 이름, <code>{"{actionTitle}"}</code> 체크인 안내</p>
      <div className="rounded-xl bg-slate-50 p-4"><p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">미리보기</p><p className="mt-2 text-sm font-bold text-slate-900">{title || DEFAULT_TITLE}</p><p className="mt-1 text-sm text-slate-600">{(body || DEFAULT_BODY).replaceAll("{nickname}", "민지").replaceAll("{crewName}", "아침 러닝").replaceAll("{actionTitle}", "오늘의 체크인")}</p></div>
      <div className="flex justify-end"><button type="button" onClick={() => void save()} disabled={saving || loading} className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50"><Save size={15}/>{saving ? "저장 중..." : "규칙 저장"}</button></div>
    </section>
    {rule && <p className="text-[11px] text-slate-400">마지막 수정 {rule.updatedAt ? new Date(rule.updatedAt).toLocaleString("ko-KR") : "시간 정보 없음"} · 관리자 {rule.actorName || "—"}</p>}
  </div>;
}
