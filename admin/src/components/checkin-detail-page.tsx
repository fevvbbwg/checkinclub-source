"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, ArrowUpRight, Flag, Heart, MessageSquare, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/admin-shell";
import { deleteAdminCheckin, deleteAdminCheckinComment, getAdminCheckinComments, getAdminCheckinDetail, getAdminRecords, watchAdminRecordEvents, type AdminCheckIn, type AdminCheckInComment, type AdminRecord } from "@/services/adminApi";

function dateLabel(value: string | null) {
  if (!value) return "시간 정보 없음";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString("ko-KR");
}

export default function CheckinDetailPage({ checkInId }: { checkInId: number }) {
  const [checkin, setCheckin] = useState<AdminCheckIn | null>(null);
  const [reports, setReports] = useState<AdminRecord[]>([]);
  const [comments, setComments] = useState<AdminCheckInComment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    let sequence = 0;
    const load = () => {
      const currentSequence = ++sequence;
      Promise.allSettled([
        getAdminCheckinDetail(checkInId, controller.signal),
        getAdminCheckinComments(checkInId, controller.signal),
        getAdminRecords("REPORT", "", controller.signal),
        getAdminRecords("ADMIN_AUDIT", "", controller.signal),
      ]).then(([checkinResult, commentsResult, reportsResult, auditResult]) => {
        if (!active || currentSequence !== sequence) return;
        if (checkinResult.status === "fulfilled") setCheckin(checkinResult.value);
        else setError(checkinResult.reason instanceof Error ? checkinResult.reason.message : "체크인 상세를 불러오지 못했습니다.");
        const partialErrors: string[] = [];
        if (commentsResult.status === "rejected") partialErrors.push("댓글");
        if (reportsResult.status === "rejected") partialErrors.push("신고");
        if (auditResult.status === "rejected") partialErrors.push("조치 이력");
        if (checkinResult.status === "fulfilled") setError(partialErrors.length ? `${partialErrors.join(", ")} 조회에 실패했습니다. 표시된 정보는 최신이 아닐 수 있습니다.` : "");
        if (commentsResult.status === "fulfilled") setComments(commentsResult.value);
        const records = [
          ...(reportsResult.status === "fulfilled" ? reportsResult.value : []),
          ...(auditResult.status === "fulfilled" ? auditResult.value : []),
        ].filter((record) => record.title.match(new RegExp(`CHECKIN\\s*#${checkInId}\\b`, "i")) || record.content?.includes(`checkin/${checkInId}`));
        setReports(records.sort((a, b) => new Date(b.createdAt ?? 0).getTime() - new Date(a.createdAt ?? 0).getTime()));
      }).finally(() => { if (active) setLoading(false); });
    };
    load();
    void watchAdminRecordEvents("ALL", load, controller.signal);
    return () => { active = false; controller.abort(); };
  }, [checkInId]);

  async function removeComment(comment: AdminCheckInComment) {
    if (busy) return;
    const reason = window.prompt("댓글 삭제 사유를 입력해 주세요.");
    if (!reason?.trim()) return;
    setBusy(true);
    try {
      await deleteAdminCheckinComment(comment.commentId, reason.trim());
      setComments((current) => current.filter((item) => item.commentId !== comment.commentId));
      setCheckin(await getAdminCheckinDetail(checkInId));
    } catch (cause) { setError(cause instanceof Error ? cause.message : "댓글 삭제 결과를 확인하지 못했습니다."); }
    finally { setBusy(false); }
  }

  async function removeCheckin() {
    if (busy) return;
    const reason = window.prompt("체크인 삭제 사유를 입력해 주세요.");
    if (!reason?.trim() || !window.confirm("이 체크인을 삭제할까요?")) return;
    setBusy(true);
    try { await deleteAdminCheckin(checkInId, reason.trim()); window.location.assign("/checkins"); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "체크인을 삭제하지 못했습니다."); }
    finally { setBusy(false); }
  }

  if (loading) return <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">체크인 상세를 불러오는 중...</div>;
  if (!checkin) return <div><Link href="/checkins" className="mb-4 inline-flex items-center gap-2 text-sm font-semibold text-slate-600"><ArrowLeft size={16}/>체크인 목록</Link><p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{error || "체크인을 찾을 수 없습니다."}</p></div>;

  return <div className="space-y-5">
    <Link href="/checkins" className="inline-flex items-center gap-2 text-xs font-semibold text-slate-500 hover:text-slate-900"><ArrowLeft size={15}/>체크인 목록</Link>
    <PageHeader eyebrow={`체크인 #${checkin.checkInId}`} title={checkin.nickname || `회원 #${checkin.userId ?? "—"}`} description={`${checkin.goalTitle || "목표 미지정"}${checkin.actionTitle ? ` · ${checkin.actionTitle}` : ""} · ${dateLabel(checkin.checkinTime || checkin.checkinDate)}`} />
    <div className="flex justify-end"><button onClick={removeCheckin} className="inline-flex items-center gap-2 rounded-lg border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50"><Trash2 size={14}/>체크인 삭제</button></div>
    {error && <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">{error}</p>}
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
        <span className="rounded-full bg-slate-100 px-2.5 py-1 font-bold">{checkin.status || "상태 미확인"}</span>
        <span className="flex items-center gap-1"><Heart size={14} className="text-rose-500"/>{checkin.likeCount}</span>
        <span className="flex items-center gap-1"><MessageSquare size={14} className="text-blue-500"/>{checkin.commentCount}</span>
        {checkin.userId && <Link href={`/users/${checkin.userId}`} className="ml-auto inline-flex items-center gap-1 font-semibold text-blue-700">회원 상세 <ArrowUpRight size={13}/></Link>}
      </div>
      <p className="mt-5 whitespace-pre-wrap text-sm leading-6 text-slate-800">{checkin.note || "내용이 없습니다."}</p>
      {checkin.proofImageUrl && <a href={checkin.proofImageUrl} target="_blank" rel="noreferrer" className="mt-4 inline-block"><img src={checkin.proofImageUrl} alt="체크인 인증 사진" className="max-h-96 max-w-full rounded-xl border border-slate-200 object-contain"/></a>}
    </section>
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900"><MessageSquare size={16}/>댓글 <span className="ml-auto text-xs text-slate-400">{comments.length}건</span></h2>
      {comments.length ? <div className="divide-y divide-slate-100">{comments.map((comment) => <article key={comment.commentId} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0"><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><span className="text-xs font-bold text-slate-800">{comment.nickname || `회원 #${comment.userId}`}</span><time className="text-[10px] text-slate-400">{dateLabel(comment.createdAt)}</time></div><p className="mt-1 whitespace-pre-wrap text-sm leading-5 text-slate-700">{comment.content}</p></div><button onClick={() => void removeComment(comment)} aria-label="댓글 삭제" title="댓글 삭제" className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-700"><Trash2 size={14}/></button></article>)}</div> : <p className="py-4 text-center text-xs text-slate-400">댓글이 없습니다.</p>}
    </section>
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900"><Flag size={16}/>신고와 처리 기록 <span className="ml-auto text-xs text-slate-400">{reports.length}건</span></h2>
      {reports.length ? <div className="divide-y divide-slate-100">{reports.map((record) => <article key={`${record.recordType}-${record.id}`} className="py-3 first:pt-0 last:pb-0"><div className="flex flex-wrap items-center gap-2"><span className="text-sm font-semibold text-slate-800">{record.title}</span><span className="rounded-full bg-slate-100 px-2 py-1 text-[10px] font-bold text-slate-600">{record.status}</span><time className="ml-auto text-xs text-slate-400">{dateLabel(record.updatedAt || record.createdAt)}</time></div>{record.content && <p className="mt-2 whitespace-pre-wrap text-xs leading-5 text-slate-600">{record.content}</p>}{record.recordType === "REPORT" && <Link href="/inbox" className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-rose-700">처리함에서 조치 <ArrowUpRight size={13}/></Link>}</article>)}</div> : <p className="py-4 text-center text-xs text-slate-400">연결된 신고·관리 기록이 없습니다.</p>}
    </section>
  </div>;
}
