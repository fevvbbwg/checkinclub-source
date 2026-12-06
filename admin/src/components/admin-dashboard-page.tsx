"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { Activity, ArrowRight, BellRing, CalendarDays, CheckCircle2, CircleAlert, Clock3, Flag, MessageSquare, RefreshCw, Users } from "lucide-react";
import { PageHeader } from "@/components/admin-shell";
import {
  getAdminCheckins,
  getAdminRecords,
  getAdminStatsSummary,
  getAdminSystemStatus,
  getAdminSystemErrors,
  getAdminStatsAnalytics,
  getDashboardSummary,
  watchAdminRecordEvents,
  type AdminCheckIn,
  type AdminStatsSummary,
  type AdminStatsAnalytics,
  type AdminRecord,
  type AdminSystemStatus,
  type DashboardSummaryResponse,
} from "@/services/adminApi";

function dateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function shortDate(value: string | null) {
  if (!value) return "날짜 정보 없음";
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? value.slice(0, 10) : parsed.toLocaleString("ko-KR", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

function statusLabel(status: string | null) {
  if (status === "VERIFIED") return "완료";
  if (status === "PENDING") return "검토 대기";
  if (status === "REJECTED") return "반려";
  return status ?? "상태 없음";
}

export default function AdminDashboardPage({ preview = false }: { preview?: boolean }) {
  const previewTime = (hoursAgo: number) => new Date(Date.UTC(2026, 9, 27, 3) - hoursAgo * 60 * 60 * 1000).toISOString();
  const [summary, setSummary] = useState<DashboardSummaryResponse | null>(preview ? { totalUsers: 1284, todayCheckins: 142, activeCrews: 36, systemLoad: 42 } : null);
  const [stats, setStats] = useState<AdminStatsSummary | null>(preview ? { totalUsers: 1284, totalCheckins: 8421, todayCheckins: 142, activeCrews: 36, totalGoals: 512, activeGoals: 128, totalReports: 18, openReports: 3, totalPushRequests: 9 } : null);
  const [operationsStats, setOperationsStats] = useState<AdminStatsAnalytics | null>(null);
  const [checkins, setCheckins] = useState<AdminCheckIn[]>(preview ? [
    { checkInId: 901, userId: 42, nickname: "민지", goalTitle: "매일 5km 달리기", actionTitle: "아침 러닝", checkinDate: previewTime(1), checkinTime: previewTime(1), note: null, proofImageUrl: null, status: "VERIFIED", likeCount: 8, commentCount: 2 },
    { checkInId: 900, userId: 17, nickname: "도윤", goalTitle: "하루 30분 독서", actionTitle: "체크인", checkinDate: previewTime(2), checkinTime: previewTime(2), note: null, proofImageUrl: null, status: "PENDING", likeCount: 3, commentCount: 0 },
  ] : []);
  const [reports, setReports] = useState<AdminRecord[]>(preview ? [
    { id: 31, recordType: "REPORT", title: "체크인 게시물 신고 · 민지", content: "부적절한 게시물 신고", status: "OPEN", priority: "HIGH", assignee: null, relatedId: 901, actorName: "member42", metadata: null, createdAt: previewTime(28), updatedAt: previewTime(28) },
    { id: 30, recordType: "REPORT", title: "댓글 신고 · 도윤", content: "반복 댓글 신고", status: "IN_PROGRESS", priority: "NORMAL", assignee: "관리자", relatedId: 900, actorName: "member17", metadata: null, createdAt: previewTime(3), updatedAt: previewTime(2) },
  ] : []);
  const [requests, setRequests] = useState<AdminRecord[]>(preview ? [
    { id: 29, recordType: "USER_DATA_REQUEST", title: "DELETE 요청 · user42", content: "계정 탈퇴 요청", status: "OPEN", priority: "NORMAL", assignee: null, relatedId: 42, actorName: "user42", metadata: null, createdAt: previewTime(1), updatedAt: previewTime(1) },
  ] : []);
  const [feedback, setFeedback] = useState<AdminRecord[]>([]);
  const [systemErrors, setSystemErrors] = useState<AdminRecord[]>([]);
  const [system, setSystem] = useState<AdminSystemStatus | null>(preview ? { cpuUsage: 42, memoryUsage: 61, uptime: "12일 4시간 20분", tasks: null } : null);
  const [recordErrors, setRecordErrors] = useState({ reports: false, requests: false, feedback: false });
  const [systemErrorsError, setSystemErrorsError] = useState(false);
  const [connected, setConnected] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const refreshDashboard = useRef<() => void>(() => {});
  const [lastUpdatedAt, setLastUpdatedAt] = useState<number | null>(null);
  const [loading, setLoading] = useState(!preview);
  const [error, setError] = useState<string | null>(null);
  const [statsError, setStatsError] = useState(false);
  const [operationsStatsError, setOperationsStatsError] = useState(false);
  const [checkinsError, setCheckinsError] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);

  useEffect(() => {
    const updateTime = () => setCurrentTime(Date.now());
    updateTime();
    const interval = window.setInterval(updateTime, 60_000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    if (preview) return;
    let active = true;
    let controller: AbortController | undefined;
    let inFlight = false;
    let refreshPending = false;
    const load = () => {
      if (!active) return;
      if (inFlight) {
        refreshPending = true;
        return;
      }
      inFlight = true;
      setRefreshing(true);
      controller = new AbortController();
      const requestController = controller;
      const today = new Date();
      const from = dateKey(new Date(today.getFullYear(), today.getMonth(), today.getDate() - 6));
      const to = dateKey(today);
      Promise.allSettled([
        getDashboardSummary({ signal: requestController.signal }),
        getAdminStatsSummary(requestController.signal),
        getAdminStatsAnalytics(from, to, requestController.signal),
        getAdminCheckins("ALL", 0, 100, requestController.signal),
        getAdminRecords("REPORT", "", requestController.signal),
        getAdminRecords("USER_DATA_REQUEST", "", requestController.signal),
        getAdminRecords("USER_FEEDBACK", "", requestController.signal),
        getAdminSystemStatus(requestController.signal),
        getAdminSystemErrors(requestController.signal),
      ])
        .then(([dashboardResult, statsResult, operationsStatsResult, checkinsResult, reportsResult, requestsResult, feedbackResult, systemResult, systemErrorsResult]) => {
          if (!active || requestController.signal.aborted) return;
          if (dashboardResult.status === "fulfilled") {
            setSummary(dashboardResult.value);
            setError(null);
          } else {
            setSummary(null);
            setError("대시보드 데이터를 불러오지 못했습니다. 백엔드 연결과 로그인 상태를 확인하세요.");
          }
          if (statsResult.status === "fulfilled") {
            setStats(statsResult.value);
            setStatsError(false);
          } else {
            setStats(null);
            setStatsError(true);
          }
          if (operationsStatsResult.status === "fulfilled") {
            setOperationsStats(operationsStatsResult.value);
            setOperationsStatsError(false);
          } else {
            setOperationsStats(null);
            setOperationsStatsError(true);
          }
          if (checkinsResult.status === "fulfilled") {
            setCheckins(checkinsResult.value.content);
            setCheckinsError(false);
          } else {
            setCheckins([]);
            setCheckinsError(true);
          }
          setReports(reportsResult.status === "fulfilled" ? reportsResult.value : []);
          setRequests(requestsResult.status === "fulfilled" ? requestsResult.value : []);
          setFeedback(feedbackResult.status === "fulfilled" ? feedbackResult.value : []);
          setRecordErrors({
            reports: reportsResult.status === "rejected",
            requests: requestsResult.status === "rejected",
            feedback: feedbackResult.status === "rejected",
          });
          if (systemResult.status === "fulfilled") setSystem(systemResult.value);
          else setSystem(null);
          setSystemErrors(systemErrorsResult.status === "fulfilled" ? systemErrorsResult.value.filter((record) => record.status === "OPEN") : []);
          setSystemErrorsError(systemErrorsResult.status === "rejected");
          setLastUpdatedAt(Date.now());
        })
        .finally(() => {
          inFlight = false;
          if (!active || requestController.signal.aborted) return;
          setLoading(false);
          setRefreshing(false);
          if (refreshPending) {
            refreshPending = false;
            load();
          }
        });
    };
    refreshDashboard.current = load;
    load();
    const activityController = new AbortController();
    void watchAdminRecordEvents("ALL", load, activityController.signal, (value) => {
      if (active) setConnected(value);
    });
    const interval = window.setInterval(load, 10000);
    return () => { active = false; refreshDashboard.current = () => {}; controller?.abort(); activityController.abort(); window.clearInterval(interval); };
  }, [preview]);

  const week = useMemo(() => {
    const today = new Date();
    const dates = Array.from({ length: 7 }, (_, index) => {
      const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 6 + index);
      return { key: dateKey(date), label: date.toLocaleDateString("ko-KR", { weekday: "short" }) };
    });
    const counts = new Map((operationsStats?.dailyTrend ?? []).map((item) => [item.date.slice(0, 10), item.checkins]));
    return dates.map((date) => ({ ...date, count: counts.get(date.key) ?? 0 }));
  }, [operationsStats]);
  const maxWeekCount = Math.max(1, ...week.map(({ count }) => count));
  const failedRecordLabels = [
    ...(recordErrors.reports ? ["신고"] : []),
    ...(recordErrors.requests ? ["회원 요청"] : []),
    ...(recordErrors.feedback ? ["앱 의견"] : []),
  ];

  const actionable = [...reports, ...requests, ...feedback]
    .filter((record) => !["RESOLVED", "COMPLETED", "FULFILLED", "CLOSED", "ARCHIVED", "DONE"].includes(record.status.toUpperCase()))
    .sort((a, b) => {
      const urgency = (item: AdminRecord) => (item.recordType === "REPORT" && item.createdAt && currentTime - new Date(item.createdAt).getTime() > 24 * 60 * 60 * 1000 ? 2 : 0) + (item.priority === "HIGH" ? 1 : 0);
      return urgency(b) - urgency(a) || new Date(a.createdAt ?? 0).getTime() - new Date(b.createdAt ?? 0).getTime();
    });
  const overdueReportCount = actionable.filter((record) => record.recordType === "REPORT" && record.createdAt && currentTime - new Date(record.createdAt).getTime() > 24 * 60 * 60 * 1000).length;
  const systemWarnings = [
    ...(system?.cpuUsage != null && system.cpuUsage > 80 ? [`CPU 사용률 ${system.cpuUsage}%`] : []),
    ...(system?.memoryUsage != null && system.memoryUsage > 85 ? [`메모리 사용률 ${system.memoryUsage}%`] : []),
    ...(system?.databaseStatus === "DOWN" ? ["데이터베이스 연결 오류"] : []),
    ...(systemErrors.length ? [`미확인 서버 오류 ${systemErrors.length}건`] : []),
    ...(systemErrorsError ? ["서버 오류 목록 조회 실패"] : []),
    ...(system?.tasks ?? []).filter((task) => !["OK", "SUCCESS", "HEALTHY", "COMPLETED"].includes(task.status.toUpperCase())).map((task) => `${task.name}: ${task.status}`),
  ];

  const kpis = [
    { label: "오늘 체크인", value: summary?.todayCheckins, suffix: "건", hint: "오늘 기준", icon: CheckCircle2, tone: "emerald", href: "/checkins" },
    { label: "활성 회원", value: operationsStats?.summary.activeMembers, suffix: "명", hint: "최근 7일 체크인 회원", icon: Users, tone: "blue", href: "/stats/users" },
    { label: "활성 크루", value: summary?.activeCrews, suffix: "개", hint: "모집·운영 중", icon: Flag, tone: "violet", href: "/crews" },
    { label: "목표 완료율", value: operationsStats?.summary.cohortCompletionRate, suffix: "%", hint: "최근 7일 시작 목표 기준", icon: CheckCircle2, tone: "blue", href: "/stats/checkins" },
    { label: "시스템 사용률", value: summary?.systemLoad, suffix: "%", hint: summary?.systemLoad == null ? "측정 불가" : summary.systemLoad > 80 ? "확인 필요" : "정상 범위", icon: Activity, tone: summary?.systemLoad != null && summary.systemLoad > 80 ? "rose" : "slate", href: "/system" },
  ] as const;

  const quickLinks = [
    { href: "/users", title: "회원 관리", detail: "회원 상태와 계정 확인", icon: Users },
    { href: "/checkins", title: "체크인 검수", detail: "최근 인증 활동 확인", icon: CheckCircle2 },
    { href: "/inbox", title: "통합 처리함", detail: "신고와 회원 요청 확인", icon: Flag },
    { href: "/stats/checkins", title: "체크인 통계", detail: "누적·오늘 집계 보기", icon: CalendarDays },
  ];

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="운영 현황" title="오늘의 운영" description="먼저 처리할 일과 주의가 필요한 상태를 확인하세요." />
      {!preview && <div className="flex flex-wrap items-center justify-end gap-3 text-xs text-slate-500">
        <span role="status">{connected ? "실시간 연결됨" : "실시간 재연결 중 · 10초마다 조회"}</span>
        {lastUpdatedAt && <span>최근 조회 {new Date(lastUpdatedAt).toLocaleTimeString("ko-KR")}</span>}
        <button type="button" disabled={refreshing} onClick={() => refreshDashboard.current()} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-2 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"><RefreshCw size={14} className={refreshing ? "animate-spin" : ""}/>{refreshing ? "갱신 중" : "새로고침"}</button>
      </div>}
      {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm font-semibold text-rose-700">{error}</div>}

      <section aria-label="관리자 확인 알림" aria-live="polite" className="overflow-hidden rounded-2xl border border-rose-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
          <div className="flex items-center gap-3"><span className="rounded-xl bg-rose-50 p-2.5 text-rose-600"><BellRing size={19}/></span><div><h2 className="text-base font-bold text-slate-900">관리자 확인 알림</h2><p className="mt-1 text-xs text-slate-500">24시간 초과 신고와 높은 우선순위부터 표시합니다.</p></div></div>
          <div className="flex items-center gap-3"><span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700"><span className="size-1.5 rounded-full bg-emerald-500"/>자동 갱신</span><Link href="/inbox" className="inline-flex items-center gap-1 text-xs font-bold text-rose-600">처리함 열기 <ArrowRight size={14} /></Link></div>
        </div>
        <div className="grid gap-3 border-b border-slate-100 px-5 py-4 sm:grid-cols-2 xl:grid-cols-4 sm:px-6">
          <Link href="/inbox" className="flex items-center gap-3 rounded-xl bg-rose-50 p-3 hover:bg-rose-100"><CircleAlert size={18} className="text-rose-600"/><span className="flex-1 text-sm font-semibold text-slate-700">미처리 신고</span><strong className="text-lg text-rose-700">{loading || recordErrors.reports ? "—" : actionable.filter((item) => item.recordType === "REPORT").length}</strong></Link>
          <Link href="/inbox" className="flex items-center gap-3 rounded-xl bg-amber-50 p-3 hover:bg-amber-100"><Users size={18} className="text-amber-600"/><span className="flex-1 text-sm font-semibold text-slate-700">회원 요청</span><strong className="text-lg text-amber-700">{loading || recordErrors.requests ? "—" : actionable.filter((item) => item.recordType === "USER_DATA_REQUEST").length}</strong></Link>
          <Link href="/inbox" className="flex items-center gap-3 rounded-xl bg-blue-50 p-3 hover:bg-blue-100"><MessageSquare size={18} className="text-blue-600"/><span className="flex-1 text-sm font-semibold text-slate-700">앱 의견</span><strong className="text-lg text-blue-700">{loading || recordErrors.feedback ? "—" : actionable.filter((item) => item.recordType === "USER_FEEDBACK").length}</strong></Link>
          <Link href="/inbox" className="flex items-center gap-3 rounded-xl bg-slate-50 p-3 hover:bg-slate-100"><Clock3 size={18} className="text-slate-600"/><span className="flex-1 text-sm font-semibold text-slate-700">24시간 초과 신고</span><strong className="text-lg text-slate-800">{loading || recordErrors.reports ? "—" : overdueReportCount}</strong></Link>
        </div>
        {failedRecordLabels.length > 0 && <p role="alert" className="px-6 py-5 text-sm text-rose-600">{failedRecordLabels.join("·")} 조회에 실패했습니다. 해당 건수는 확인할 수 없으며, 조회에 성공한 항목만 표시합니다.</p>}
        {actionable.length ? <div className="divide-y divide-slate-100">
          {actionable.slice(0, 5).map((item) => <Link key={`${item.recordType}-${item.id}`} href="/inbox" className="flex flex-wrap items-center gap-3 px-5 py-3 hover:bg-slate-50 sm:px-6">
            <span className={`rounded-full px-2 py-1 text-[10px] font-bold ${item.recordType === "REPORT" ? "bg-rose-100 text-rose-700" : item.recordType === "USER_FEEDBACK" ? "bg-blue-100 text-blue-700" : "bg-amber-100 text-amber-800"}`}>{item.recordType === "REPORT" ? "신고" : item.recordType === "USER_FEEDBACK" ? "앱 의견" : "회원 요청"}</span>
            <span className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-800">{item.title}</span>
            {item.relatedId && <span className="text-xs text-slate-500">대상 #{item.relatedId}</span>}
            <span className="text-xs text-slate-500">담당 {item.assignee || "미지정"}</span>
            {item.recordType === "REPORT" && item.createdAt && currentTime - new Date(item.createdAt).getTime() > 24 * 60 * 60 * 1000 && <span className="rounded bg-rose-100 px-1.5 py-0.5 text-xs font-semibold text-rose-700">24시간 초과</span>}
            <span className="hidden text-xs text-slate-500 sm:block">{item.status === "IN_PROGRESS" ? "확인 중" : "접수"}</span>
            <span className="shrink-0 text-xs text-slate-400">{shortDate(item.createdAt)}</span>
          </Link>)}
        </div> : !loading ? failedRecordLabels.length === 0 && <p className="px-6 py-6 text-center text-sm text-slate-500">현재 처리 대기 중인 신고·회원 요청·앱 의견이 없습니다.</p> : <p className="px-6 py-6 text-center text-sm text-slate-400">처리 현황을 불러오는 중...</p>}
      </section>

      {(systemWarnings.length > 0 || !system) && <section aria-label="서비스 주의 상태" className={`flex flex-wrap items-center gap-3 rounded-xl border p-4 ${systemWarnings.length ? "border-amber-200 bg-amber-50" : "border-slate-200 bg-slate-50"}`}>
        <Activity size={18} className={systemWarnings.length ? "text-amber-700" : "text-slate-500"}/>
        <div className="min-w-0 flex-1"><p className="text-sm font-bold text-slate-800">{systemWarnings.length ? "확인이 필요한 서비스 상태" : "시스템 상태 데이터 없음"}</p><p className="mt-1 text-xs text-slate-600">{systemWarnings.length ? systemWarnings.join(" · ") : "시스템 상태를 확인할 수 없습니다."}</p></div>
        <Link href="/system" className="text-xs font-bold text-slate-700">시스템 상태 <ArrowRight size={13} className="inline"/></Link>
      </section>}

      <section aria-label="핵심 서비스 지표" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {kpis.map(({ label, value, suffix, hint, icon: Icon, tone, href }) => (
          <Link href={href} key={label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-rose-200 hover:shadow-md">
            <div className="flex items-start justify-between">
              <div><p className="text-xs font-semibold text-slate-500">{label}</p><p className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900">{loading ? "—" : value ?? "—"}<span className="ml-1 text-base font-bold text-slate-500">{loading || value == null ? "" : suffix}</span></p></div>
              <span className={`rounded-xl p-2.5 ${tone === "blue" ? "bg-blue-50 text-blue-600" : tone === "emerald" ? "bg-emerald-50 text-emerald-600" : tone === "violet" ? "bg-violet-50 text-violet-600" : tone === "rose" ? "bg-rose-50 text-rose-600" : "bg-slate-100 text-slate-600"}`}><Icon size={19} /></span>
            </div>
            <p className="mt-3 text-xs text-slate-400">{hint}</p>
          </Link>
        ))}
      </section>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(320px,1fr)]">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div><h2 className="text-base font-bold text-slate-900">최근 7일 체크인</h2><p className="mt-1 text-xs text-slate-500">백엔드 기간별 집계 · 오늘 포함</p></div>
            <Link href="/checkins" className="inline-flex items-center gap-1 text-xs font-bold text-rose-600 hover:text-rose-700">전체 보기 <ArrowRight size={14} /></Link>
          </div>
          {operationsStatsError && !loading ? <p role="alert" className="mt-7 text-center text-sm text-rose-600">기간별 체크인 통계를 불러오지 못했습니다.</p> : <div className="mt-7 grid h-44 grid-cols-7 items-end gap-2 border-b border-slate-100 pb-2 sm:gap-4" aria-label="최근 7일 일별 체크인 수">
            {week.map(({ key, label, count }) => (
              <div key={key} className="flex h-full flex-col items-center justify-end gap-2">
                <span className="text-[11px] font-semibold text-slate-500">{count}</span>
                <div className="flex h-32 w-full items-end rounded-t-lg bg-slate-50">
                  <div title={`${key}: ${count}건`} className="w-full rounded-t-lg bg-gradient-to-t from-rose-600 to-rose-400 transition-all" style={{ height: `${Math.max(count ? 12 : 3, (count / maxWeekCount) * 100)}%` }} />
                </div>
                <span className="text-[11px] font-medium text-slate-400">{label}</span>
              </div>
            ))}
          </div>}
          {checkins.length === 0 && !loading && !checkinsError && <p className="mt-3 text-center text-xs text-slate-400">아직 표시할 체크인 활동이 없습니다.</p>}
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <h2 className="text-base font-bold text-slate-900">운영 바로가기</h2>
          <p className="mt-1 text-xs text-slate-500">자주 확인하는 관리자 메뉴</p>
          <div className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-1">
            {quickLinks.map(({ href, title, detail, icon: Icon }) => (
              <Link key={href} href={href} className="group flex items-center gap-3 rounded-xl border border-slate-100 p-3 transition hover:border-rose-200 hover:bg-rose-50/50">
                <span className="rounded-lg bg-slate-100 p-2 text-slate-600 transition group-hover:bg-white group-hover:text-rose-600"><Icon size={17} /></span>
                <span className="min-w-0 flex-1"><span className="block text-sm font-bold text-slate-800">{title}</span><span className="mt-0.5 block text-xs text-slate-400">{detail}</span></span>
                <ArrowRight size={15} className="text-slate-300 group-hover:text-rose-500" />
              </Link>
            ))}
          </div>
        </section>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(320px,1fr)]">
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <div><h2 className="text-base font-bold text-slate-900">최근 체크인 활동</h2><p className="mt-1 text-xs text-slate-500">백엔드에 저장된 최신 인증</p></div>
            <Link href="/checkins" className="text-xs font-bold text-slate-500 hover:text-rose-600">더 보기</Link>
          </div>
          {loading ? <p className="p-8 text-center text-sm text-slate-400">활동을 불러오는 중...</p> : checkins.length ? <div className="divide-y divide-slate-100">
            {checkins.slice(0, 5).map((item) => (
              <Link key={item.checkInId} href={`/checkins/${item.checkInId}`} className="flex items-center gap-3 px-5 py-3.5 hover:bg-slate-50">
                <span className="rounded-full bg-emerald-50 p-2 text-emerald-600"><CheckCircle2 size={16} /></span>
                <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-slate-800">{item.nickname || `회원 #${item.userId ?? "—"}`} · {item.actionTitle || "체크인"}</p><p className="mt-1 truncate text-xs text-slate-400">{item.goalTitle || "목표 미지정"}</p></div>
                <div className="shrink-0 text-right"><span className="rounded-full bg-slate-100 px-2 py-1 text-[10px] font-bold text-slate-600">{statusLabel(item.status)}</span><p className="mt-1.5 text-[10px] text-slate-400">{shortDate(item.checkinTime ?? item.checkinDate)}</p></div>
              </Link>
            ))}
          </div> : checkinsError ? <p role="alert" className="p-8 text-center text-sm text-rose-600">체크인 기록을 불러오지 못했습니다.</p> : <p className="p-8 text-center text-sm text-slate-400">최근 체크인 기록이 없습니다.</p>}
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <h2 className="text-base font-bold text-slate-900">운영 요약</h2><p className="mt-1 text-xs text-slate-500">서비스 DB의 현재 집계</p>
          <div className="mt-4 divide-y divide-slate-100">
            {[
              ["전체 목표", stats?.totalGoals], ["진행 중 목표", stats?.activeGoals],
              ["누적 신고 기록", stats?.totalReports], ["미처리 신고 기록", stats?.openReports],
            ].map(([label, value]) => <div key={String(label)} className="flex items-center justify-between py-3"><span className="text-sm text-slate-500">{label}</span><span className="text-sm font-bold text-slate-800">{loading ? "—" : typeof value === "number" ? value.toLocaleString() : "—"}</span></div>)}
          </div>
          {statsError && !loading && <p className="mt-2 text-xs text-rose-600">세부 집계를 불러오지 못했습니다.</p>}
        </section>
      </div>
    </div>
  );
}
