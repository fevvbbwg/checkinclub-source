"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, ArrowUpRight, Flag, Footprints, Goal, Users } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { PageHeader } from "@/components/admin-shell";
import { getAdminRecords, watchAdminRecordEvents, getAdminUserCheckins, getAdminUserCrews, getAdminUserDetail, getAdminUserGoalHistory, type AdminCheckIn, type AdminCrewMembership, type AdminRecord, type AdminUser } from "@/services/adminApi";

function displayDate(value: string | null) {
  if (!value) return "시간 정보 없음";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString("ko-KR");
}

export default function UserDetailPage({ userId }: { userId: number }) {
  const [user, setUser] = useState<AdminUser | null>(null);
  const [checkins, setCheckins] = useState<AdminCheckIn[]>([]);
  const [crews, setCrews] = useState<AdminCrewMembership[]>([]);
  const [goals, setGoals] = useState<{ originalGoalId: number; goalTitle: string; bestMedal: string | null; attempts: { goalId: number; attemptNumber: number; medal: string | null; checkInRate: number | null; startDate: string | null; targetDate: string | null; completionRate: number | null }[] }[]>([]);
  const [requests, setRequests] = useState<AdminRecord[]>([]);
  const [reports, setReports] = useState<AdminRecord[]>([]);
  const [audits, setAudits] = useState<AdminRecord[]>([]);
  const [activities, setActivities] = useState<AdminRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    const signal = controller.signal;
    let sequence = 0;
    const load = () => {
      const currentSequence = ++sequence;
      Promise.allSettled([
        getAdminUserDetail(userId, signal),
        getAdminUserCheckins(userId, 0, 20, signal),
        getAdminUserCrews(userId, signal),
        getAdminUserGoalHistory(userId, signal),
        getAdminRecords("USER_DATA_REQUEST", "", signal),
        getAdminRecords("REPORT", "", signal),
        getAdminRecords("ADMIN_AUDIT", "", signal),
        getAdminRecords("USER_ACTIVITY", "", signal),
      ]).then(([userResult, checkinsResult, crewsResult, goalsResult, requestsResult, reportsResult, auditsResult, activitiesResult]) => {
        if (!active || currentSequence !== sequence) return;
        if (userResult.status === "fulfilled") setUser(userResult.value);
        else setError(userResult.reason instanceof Error ? userResult.reason.message : "회원 정보를 불러오지 못했습니다.");
        const partialErrors: string[] = [];
        if (crewsResult.status === "rejected") partialErrors.push("크루");
        if (checkinsResult.status === "rejected") partialErrors.push("체크인");
        if (goalsResult.status === "rejected") partialErrors.push("목표");
        if (requestsResult.status === "rejected") partialErrors.push("회원 요청");
        if (reportsResult.status === "rejected") partialErrors.push("신고");
        if (auditsResult.status === "rejected") partialErrors.push("조치 이력");
        if (activitiesResult.status === "rejected") partialErrors.push("활동");
        if (userResult.status === "fulfilled") setError(partialErrors.length ? `${partialErrors.join(", ")} 조회에 실패했습니다. 표시된 정보는 최신이 아닐 수 있습니다.` : "");
        if (checkinsResult.status === "fulfilled") setCheckins(checkinsResult.value.content);
        if (crewsResult.status === "fulfilled") setCrews(crewsResult.value);
        if (goalsResult.status === "fulfilled") setGoals(goalsResult.value.histories ?? []);
        const requestItems = requestsResult.status === "fulfilled" ? requestsResult.value.filter((item) => item.relatedId === userId) : [];
        const reportItems = reportsResult.status === "fulfilled" ? reportsResult.value.filter((item) => item.title.includes(`USER #${userId}`)) : [];
        const auditItems = auditsResult.status === "fulfilled" ? auditsResult.value.filter((item) => (item.title.includes("USER") && item.title.includes(`#${userId}`))) : [];
        const activityItems = activitiesResult.status === "fulfilled" ? activitiesResult.value.filter((item) => item.actorName === (userResult.status === "fulfilled" ? userResult.value.username : null)) : [];
        setRequests(requestItems);
        setReports(reportItems);
        setAudits(auditItems);
        setActivities(activityItems);
      }).finally(() => { if (active) setLoading(false); });
    };
    load();
    void watchAdminRecordEvents("ALL", load, controller.signal);
    return () => { active = false; controller.abort(); };
  }, [userId]);

  const events = [...reports, ...requests, ...audits, ...activities]
    .sort((a, b) => new Date(b.createdAt ?? 0).getTime() - new Date(a.createdAt ?? 0).getTime());

  if (loading) return <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">회원 상세를 불러오는 중...</div>;
  if (!user) return <div><Link href="/users" className="mb-4 inline-flex items-center gap-2 text-sm font-semibold text-slate-600"><ArrowLeft size={16}/>회원 목록</Link><p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{error || "회원 정보를 찾을 수 없습니다."}</p></div>;

  return <div className="space-y-5">
    <Link href="/users" className="inline-flex items-center gap-2 text-xs font-semibold text-slate-500 hover:text-slate-900"><ArrowLeft size={15}/>회원 목록</Link>
    <PageHeader eyebrow={`회원 #${user.id}`} title={user.nickname} description={`${user.username} · 가입 ${displayDate(user.createdAt)}`} action={<Link href="/users/suspended" className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600">회원 상태 관리 <ArrowUpRight size={13}/></Link>} />
    {error && <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">{error}</p>}

    <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="회원 요약">
      <Summary label="계정 상태" value={user.status}/><Summary label="권한" value={user.role === "ROLE_ADMIN" ? "관리자" : "일반 회원"}/><Summary label="경험치 · 포인트" value={`${user.exp.toLocaleString()} · ${user.pt.toLocaleString()}`}/><Summary label="연속 체크인" value={`${user.currentStreak}일`}/>
    </section>

    <div className="grid gap-5 xl:grid-cols-2">
      <Panel icon={Goal} title="목표 이력" count={goals.length}>
        {goals.length ? goals.map((goal) => <div key={goal.originalGoalId} className="border-b border-slate-100 py-3 last:border-0"><p className="text-sm font-semibold text-slate-800">{goal.goalTitle || `목표 #${goal.originalGoalId}`}</p><p className="mt-1 text-xs text-slate-500">최근 완주율 {goal.attempts[goal.attempts.length - 1]?.completionRate ?? 0}% · 시도 {goal.attempts.length}회</p></div>) : <Empty text="연결된 목표 이력이 없습니다."/>}
      </Panel>
      <Panel icon={Users} title="참여 크루" count={crews.length}>
        {crews.length ? crews.map((crew) => <Link key={crew.crewId} href={`/crews/${crew.crewId}`} className="flex items-center justify-between gap-3 border-b border-slate-100 py-3 last:border-0 hover:text-rose-700"><span><span className="block text-sm font-semibold">{crew.crewName}</span><span className="mt-1 block text-xs text-slate-500">{crew.isLeader ? "리더" : "멤버"} · {crew.status} · {crew.currentMembersCount}명</span></span><ArrowUpRight size={15}/></Link>) : <Empty text="참여 중인 크루가 없습니다."/>}
      </Panel>
    </div>

    <Panel icon={Footprints} title="최근 체크인" count={checkins.length}>
      {checkins.length ? checkins.map((item) => <div key={item.checkInId} className="flex flex-wrap items-center gap-2 border-b border-slate-100 py-3 last:border-0 hover:bg-slate-50"><Link href={`/checkins/${item.checkInId}`} className="min-w-0 flex-1 text-sm font-semibold text-slate-800 hover:text-rose-700">{item.goalTitle || "목표 미지정"} · {item.actionTitle || "체크인"}</Link>{item.crewId && <Link href={`/crews/${item.crewId}`} className="text-xs text-violet-700">크루 #{item.crewId}</Link>}<span className="text-xs text-slate-400">{displayDate(item.checkinTime)}</span><span className="rounded-full bg-slate-100 px-2 py-1 text-[10px]">{item.status || "상태 미상"}</span></div>) : <Empty text="체크인 이력이 없습니다."/>}
      {checkins.length === 20 && <p className="mt-3 text-[11px] text-slate-400">최근 20건을 표시합니다.</p>}
    </Panel>

    <Panel icon={Flag} title="신고·요청·활동 기록" count={events.length}>
      {events.length ? events.map((record) => <article key={`${record.recordType}-${record.id}`} className="border-b border-slate-100 py-3 last:border-0"><div className="flex flex-wrap items-center gap-2"><span className="rounded-full bg-slate-100 px-2 py-1 text-[10px] font-bold text-slate-600">{record.recordType === "REPORT" ? "신고" : record.recordType === "USER_DATA_REQUEST" ? "회원 요청" : record.recordType === "ADMIN_AUDIT" ? "관리자 조치" : "앱 활동"}</span><span className="text-sm font-semibold text-slate-800">{record.title}</span><span className="ml-auto text-xs text-slate-400">{displayDate(record.createdAt)}</span></div>{record.content && <p className="mt-1 whitespace-pre-wrap text-xs leading-5 text-slate-500">{record.content}</p>}</article>) : <Empty text="연결된 신고·요청·활동 기록이 없습니다."/>}
    </Panel>
    <p className="text-[11px] text-slate-400">최근 체크인 20건과 회원 ID가 연결된 신고·요청·조치·활동 기록을 표시합니다.</p>
  </div>;
}

function Summary({ label, value }: { label: string; value: string }) { return <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><p className="text-xs font-medium text-slate-500">{label}</p><p className="mt-2 text-lg font-bold text-slate-900">{value}</p></div>; }
function Panel({ icon: Icon, title, count, children }: { icon: LucideIcon; title: string; count: number; children: ReactNode }) { return <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"><h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900"><Icon size={16} className="text-slate-500"/>{title}<span className="ml-auto text-xs text-slate-400">{count}</span></h2>{children}</section>; }
function Empty({ text }: { text: string }) { return <p className="py-4 text-center text-xs text-slate-400">{text}</p>; }
