"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { PageHeader } from "@/components/admin-shell";
import Link from "next/link";
import { getAdminCrews, getAdminPushReadiness, getAdminRecords, getAdminUsers, sendAdminPush, watchAdminRecordEvents, type AdminCrew, type AdminPushReadiness, type AdminRecord, type AdminUser } from "@/services/adminApi";

type Scope = "ALL" | "CREW" | "USER";

export default function PushPage() {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [deepLink, setDeepLink] = useState("");
  const [scope, setScope] = useState<Scope>("ALL");
  const [targetId, setTargetId] = useState("");
  const [testUserId, setTestUserId] = useState("");
  const [crews, setCrews] = useState<AdminCrew[]>([]);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [readiness, setReadiness] = useState<AdminPushReadiness | null>(null);
  const [history, setHistory] = useState<AdminRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const refresh = useCallback(async (signal?: AbortSignal) => {
    try {
      const [records, status] = await Promise.all([getAdminRecords("PUSH", "", signal), getAdminPushReadiness(signal)]);
      if (!signal?.aborted) { setHistory(records); setReadiness(status); setError(""); }
    } catch (cause) {
      if (!signal?.aborted) {
        setReadiness(null);
        setError(cause instanceof Error ? cause.message : "푸시 상태와 이력을 불러오지 못했습니다.");
      }
    } finally { if (!signal?.aborted) setLoading(false); }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void Promise.all([getAdminCrews("", 0, 100, controller.signal), getAdminUsers("", 0, 100, controller.signal)])
      .then(([crewPage, userPage]) => {
        if (!controller.signal.aborted) {
          setCrews(crewPage.content);
          setUsers(userPage.content.filter((user) => user.status === "ACTIVE"));
        }
      })
      .catch((cause) => { if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "발송 대상을 불러오지 못했습니다."); });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    let request: AbortController | undefined;
    const events = new AbortController();
    const load = () => { request?.abort(); request = new AbortController(); void refresh(request.signal); };
    load();
    void watchAdminRecordEvents("PUSH", load, events.signal);
    const interval = window.setInterval(load, 30000);
    return () => { request?.abort(); events.abort(); window.clearInterval(interval); };
  }, [refresh]);

  const targetOptions = useMemo(() => scope === "CREW" ? crews.map((crew) => ({ id: crew.crewId, label: `${crew.name} (#${crew.crewId})` })) : users.map((user) => ({ id: user.id, label: `${user.nickname} (#${user.id})` })), [crews, scope, users]);
  const sendDisabled = sending || !readiness?.ready || !title.trim() || !body.trim() || (scope !== "ALL" && !targetId);

  async function submit(testOnly: boolean) {
    if (!readiness?.ready) { setError(readiness?.message ?? "푸시 발송 준비 상태를 확인할 수 없습니다."); return; }
    if (testOnly && !testUserId) { setError("테스트 수신 회원을 선택하세요."); return; }
    const recipient = testOnly ? users.find((user) => String(user.id) === testUserId)?.nickname : scope === "ALL" ? "전체 활성 회원" : targetOptions.find((option) => String(option.id) === targetId)?.label;
    const confirmation = testOnly ? `${recipient ?? "선택한 회원"}에게 테스트 푸시를 보낼까요?` : `${recipient ?? "선택한 대상"}에게 푸시 발송을 요청할까요?`;
    if (!window.confirm(confirmation)) return;
    setSending(true); setError(""); setMessage("");
    try {
      const result = await sendAdminPush(title, body, deepLink, {
        scope,
        ...(scope !== "ALL" ? { targetId: Number(targetId) } : {}),
        testOnly,
        ...(testOnly ? { testUserId: Number(testUserId) } : {}),
      });
      setMessage(`대상 ${result.recipientCount}명 · Expo 접수 ${result.acceptedCount}명 · 요청 실패 ${result.failedCount}명. 실제 기기 수신은 아직 확인되지 않았습니다.`);
      if (!testOnly) { setTitle(""); setBody(""); setDeepLink(""); }
      await refresh();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "푸시 발송 요청에 실패했습니다."); }
    finally { setSending(false); }
  }

  return <div className="space-y-5">
    <PageHeader eyebrow="PUSH NOTIFICATIONS" title="푸시 알림 운영" description="대상과 문구를 확인하고 발송 상태를 관리합니다." />
    <Link href="/push/rules" className="inline-flex rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">체크인 자동 안내 규칙 관리</Link>
    {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
    {message && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">{message}</p>}

    <section className={`rounded-2xl border p-4 ${readiness?.ready ? "border-emerald-200 bg-emerald-50" : "border-amber-200 bg-amber-50"}`} aria-live="polite">
      <p className="text-sm font-bold text-slate-900">{readiness?.ready ? "푸시 발송 준비 완료" : "푸시 발송 비활성"}</p>
      <p className="mt-1 text-xs text-slate-700">{loading && !readiness ? "서버 준비 상태를 확인하는 중..." : readiness?.message ?? "서버 상태를 확인할 수 없습니다."} · 활성 토큰 회원 {readiness?.activeTokenRecipients ?? "—"}명</p>
    </section>

    <form onSubmit={(event) => { event.preventDefault(); void submit(false); }} className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-xs font-semibold text-slate-600">발송 대상<select value={scope} onChange={(event) => { setScope(event.target.value as Scope); setTargetId(""); }} className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm"><option value="ALL">전체 활성 회원</option><option value="CREW">특정 크루</option><option value="USER">특정 회원</option></select></label>
        {scope !== "ALL" && <label className="text-xs font-semibold text-slate-600">{scope === "CREW" ? "크루" : "회원"}<select required value={targetId} onChange={(event) => setTargetId(event.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm"><option value="">대상 선택</option>{targetOptions.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}</select></label>}
      </div>
      <label className="text-xs font-semibold text-slate-600">알림 제목<input required maxLength={100} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="알림 제목" className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm" /></label>
      <label className="text-xs font-semibold text-slate-600">알림 내용<textarea required maxLength={500} rows={4} value={body} onChange={(event) => setBody(event.target.value)} placeholder="알림 내용을 입력하세요" className="mt-1 w-full resize-y rounded-xl border border-slate-200 px-3 py-2.5 text-sm" /></label>
      <label className="text-xs font-semibold text-slate-600">앱 이동 경로<input maxLength={200} value={deepLink} onChange={(event) => setDeepLink(event.target.value)} placeholder="선택 사항" className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm" /></label>
      <section className="rounded-xl bg-slate-50 p-4" aria-label="푸시 미리보기"><p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">미리보기</p><p className="mt-2 text-sm font-bold text-slate-900">{title || "알림 제목"}</p><p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">{body || "알림 내용이 여기에 표시됩니다."}</p></section>
      <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto] sm:items-end">
        <label className="text-xs font-semibold text-slate-600">테스트 수신 회원<select value={testUserId} onChange={(event) => setTestUserId(event.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm"><option value="">테스트 대상 선택</option>{users.map((user) => <option key={user.id} value={user.id}>{user.nickname} (#{user.id})</option>)}</select></label>
        <button type="button" disabled={sending || !readiness?.ready || !title.trim() || !body.trim() || !testUserId} onClick={() => void submit(true)} className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-bold text-slate-700 disabled:opacity-50">선택 회원에게 테스트</button>
        <button type="submit" disabled={sendDisabled} className="rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50">{sending ? "요청 중..." : "확인 후 발송"}</button>
      </div>
      {!readiness?.ready && <p className="text-xs text-amber-800">서버 설정과 앱 푸시 토큰이 준비되기 전까지 발송과 테스트 발송은 차단됩니다.</p>}
    </form>

    <section><h2 className="mb-3 text-sm font-bold text-slate-800">발송 요청 기록</h2><p className="mb-2 text-xs text-slate-500">Expo 접수는 기기 수신을 뜻하지 않습니다.</p><div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">{loading ? <p className="p-8 text-center text-sm text-slate-400">불러오는 중...</p> : history.length ? history.map((item) => <article key={item.id} className="p-4"><div className="flex flex-wrap items-center justify-between gap-2"><p className="font-semibold text-slate-900">{item.title}</p><span className="text-xs text-slate-500">{item.status === "EXPO_ACCEPTED" ? "Expo 접수" : item.status === "EXPO_FAILED" ? "Expo 요청 실패" : item.status === "PARTIAL" ? "일부 실패" : item.status === "NO_RECIPIENTS" ? "대상 없음" : item.status} · {item.metadata || "수신 정보 없음"}</span></div><p className="mt-2 text-sm text-slate-600">{item.content}</p><p className="mt-2 text-[11px] text-slate-400">{item.actorName} · {item.createdAt ? new Date(item.createdAt).toLocaleString("ko-KR") : ""}</p></article>) : <p className="p-8 text-center text-sm text-slate-400">발송 요청 기록이 없습니다.</p>}</div></section>
  </div>;
}
