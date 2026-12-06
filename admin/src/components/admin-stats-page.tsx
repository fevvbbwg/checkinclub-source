"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowUpRight, RefreshCw } from "lucide-react";
import { PageHeader } from "@/components/admin-shell";
import {
  getAdminStatsAnalytics,
  getAdminStatsSummary,
  watchAdminRecordEvents,
  type AdminStatsAnalytics,
  type AdminStatsSummary,
} from "@/services/adminApi";

const config = {
  users: { eyebrow: "USER STATISTICS", title: "회원·목표 통계", description: "기간별 실제 참여와 목표 진행을 확인하고 활동이 낮은 크루를 찾습니다." },
  checkins: { eyebrow: "CHECK-IN STATISTICS", title: "체크인 통계", description: "기간별 체크인 수와 실제 참여 회원 수를 확인합니다." },
  reports: { eyebrow: "REPORT STATISTICS", title: "신고·요청 통계", description: "신고 유형과 처리 시간, 반복 신고 대상, 회원 데이터 요청을 확인합니다." },
} as const;

type Kind = keyof typeof config;
type Metric = { label: string; value: number | string; href?: string; hint?: string };

function dateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function periodDates(days: number) {
  const to = new Date();
  const from = new Date(to.getFullYear(), to.getMonth(), to.getDate() - days + 1);
  return { from: dateKey(from), to: dateKey(to) };
}

function compactDate(value: string) {
  const [, month, day] = value.split("-");
  return `${Number(month)}/${Number(day)}`;
}

function numberLabel(value: number) {
  return value.toLocaleString("ko-KR");
}

export function AdminStatsPage({ kind }: { kind: Kind }) {
  const [period, setPeriod] = useState<7 | 30 | 90>(30);
  const [data, setData] = useState<AdminStatsAnalytics | null>(null);
  const [summary, setSummary] = useState<AdminStatsSummary | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [reloadToken, setReloadToken] = useState(0);
  const dates = useMemo(() => periodDates(period), [period]);

  useEffect(() => {
    let active = true;
    let request: AbortController | undefined;
    const load = () => {
      request?.abort();
      request = new AbortController();
      const signal = request.signal;
      Promise.all([getAdminStatsAnalytics(dates.from, dates.to, signal), getAdminStatsSummary(signal)])
        .then(([analytics, totals]) => {
          if (!active || signal.aborted) return;
          setData(analytics);
          setSummary(totals);
          setError("");
        })
        .catch((cause) => {
          if (active && !signal.aborted) {
            setData(null);
            setSummary(null);
            setError(cause instanceof Error ? cause.message : "통계를 불러오지 못했습니다.");
          }
        })
        .finally(() => { if (active && !signal.aborted) setLoading(false); });
    };
    load();
    const eventController = new AbortController();
    void watchAdminRecordEvents("USER_ACTIVITY", load, eventController.signal);
    const interval = window.setInterval(load, 30000);
    return () => { active = false; request?.abort(); eventController.abort(); window.clearInterval(interval); };
  }, [dates.from, dates.to, reloadToken]);

  const metrics: Metric[] = useMemo(() => {
    if (!data) return [];
    const stats = data.summary;
    if (kind === "users") return [
      { label: "전체 회원", value: summary?.totalUsers ?? 0, hint: "누적 가입 회원" },
      { label: "기간 내 참여 회원", value: stats.activeMembers, hint: "체크인한 고유 회원" },
      { label: "기간 내 시작 목표", value: stats.goalsStarted, href: "/goals" },
      { label: "목표 완료율", value: `${stats.cohortCompletionRate}%`, hint: `선택 기간 시작 목표 중 현재 완료 ${numberLabel(stats.cohortGoalsCompleted)}건` },
      { label: "현재 일시 정지 목표", value: stats.pausedGoalsInCohort, href: "/goals" },
      { label: "기한 초과 진행 목표", value: stats.overdueActiveGoals, href: "/goals", hint: "현재 기준" },
      { label: "활성 크루", value: summary?.activeCrews ?? 0, href: "/crews" },
    ];
    if (kind === "checkins") return [
      { label: "기간 내 체크인", value: stats.checkins, href: "/checkins" },
      { label: "기간 내 참여 회원", value: stats.activeMembers, href: "/users" },
      { label: "일평균 체크인", value: Math.round(stats.checkins / period * 10) / 10, hint: `${period}일 기준` },
      { label: "누적 체크인", value: summary?.totalCheckins ?? 0, href: "/checkins" },
    ];
    return [
      { label: "기간 내 신고", value: stats.reports, href: "/inbox" },
      { label: "미처리 신고", value: stats.openReports, href: "/inbox" },
      { label: "평균 신고 처리 시간", value: stats.reportsWithResolutionTime ? `${stats.averageReportResolutionHours}시간` : "—", hint: `완료 시각이 기록된 신고 ${numberLabel(stats.reportsWithResolutionTime)}건 기준` },
      { label: "반복 신고 대상", value: stats.repeatedReportTargets, href: "/inbox", hint: "기간 내 같은 대상에 2회 이상 접수" },
      { label: "기간 내 탈퇴·데이터 요청", value: stats.dataRequests, href: "/users/requests" },
      { label: "누적 신고 기록", value: summary?.totalReports ?? 0, href: "/inbox" },
      { label: "누적 푸시 발송", value: summary?.totalPushRequests ?? 0, href: "/push" },
    ];
  }, [data, kind, period, summary]);

  const buckets = useMemo(() => {
    if (!data) return [];
    if (period !== 90) return data.dailyTrend.map((item) => ({
      label: compactDate(item.date), ...chartValues(kind, item),
    }));
    const weekly = new Map<string, { label: string; primary: number; secondary: number; tertiary: number }>();
    for (const item of data.dailyTrend) {
      const date = new Date(`${item.date}T12:00:00`);
      date.setDate(date.getDate() - ((date.getDay() + 6) % 7));
      const key = dateKey(date);
      const values = chartValues(kind, item);
      const bucket = weekly.get(key) ?? { label: compactDate(key), primary: 0, secondary: 0, tertiary: 0 };
      bucket.primary += values.primary;
      bucket.secondary += values.secondary;
      bucket.tertiary += values.tertiary;
      weekly.set(key, bucket);
    }
    return [...weekly.values()];
  }, [data, kind, period]);

  const maxChartValue = Math.max(1, ...buckets.flatMap((bucket) => [bucket.primary, bucket.secondary, bucket.tertiary]));
  const chartLegend = kind === "users" ? ["목표 시작", "목표 완료", "현재 일시 정지"] : kind === "checkins" ? ["체크인", period === 90 ? "참여 회원 일수" : "일별 참여 회원"] : ["신고", "데이터 요청"];
  const page = config[kind];

  return <div className="space-y-5">
    <PageHeader eyebrow={page.eyebrow} title={page.title} description={page.description} action={
      <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-1" aria-label="통계 조회 기간">
        {([7, 30, 90] as const).map((days) => <button key={days} type="button" aria-pressed={period === days} onClick={() => { setLoading(true); if (period === days) setReloadToken((value) => value + 1); else setPeriod(days); }} className={`rounded-lg px-3 py-2 text-xs font-bold ${period === days ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"}`}>{days}일</button>)}
      </div>
    } />
    <p className="text-xs text-slate-500">조회 기간 {dates.from} ~ {dates.to}</p>
    {error && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-rose-50 p-3 text-sm text-rose-700"><span>{error}</span><button type="button" onClick={() => { setLoading(true); setError(""); setReloadToken((value) => value + 1); }} className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold hover:bg-rose-100"><RefreshCw size={13}/>다시 불러오기</button></div>}

    <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="기간 요약 지표">
      {metrics.map((metric) => {
        const content = <><p className="text-xs font-semibold text-slate-500">{metric.label}</p><p className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900">{loading ? "—" : typeof metric.value === "number" ? numberLabel(metric.value) : metric.value}</p>{metric.hint && <p className="mt-2 text-[11px] leading-4 text-slate-400">{metric.hint}</p>}</>;
        return metric.href
          ? <Link key={metric.label} href={metric.href} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-slate-300 hover:bg-slate-50">{content}<span className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700">관련 목록 <ArrowUpRight size={12}/></span></Link>
          : <article key={metric.label} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">{content}</article>;
      })}
    </section>

    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><h2 className="text-sm font-bold text-slate-900">{period === 90 ? "주간" : "일별"} 운영 추이</h2><p className="mt-1 text-xs text-slate-500">{kind === "checkins" ? "체크인과 체크인한 고유 회원 수" : kind === "users" ? "목표 시작·완료 및 현재 일시 정지 상태" : "신고와 탈퇴·데이터 요청 건수"}</p></div>
        <div className="flex flex-wrap gap-3">{chartLegend.map((label, index) => <span key={label} className="inline-flex items-center gap-1.5 text-[11px] text-slate-500"><i className={`size-2 rounded-sm ${index === 0 ? "bg-rose-500" : index === 1 ? "bg-blue-500" : "bg-amber-500"}`}/>{label}</span>)}</div>
      </div>
      <div className="mt-6 overflow-x-auto pb-2">
        {loading ? <p className="py-12 text-center text-sm text-slate-400">추이를 불러오는 중...</p> : error ? <p className="py-12 text-center text-sm text-rose-600">현재 기간의 추이를 불러오지 못했습니다.</p> : buckets.length ? <div className="flex h-48 min-w-full items-end gap-2 border-b border-slate-100 px-1 sm:gap-3">
          {buckets.map((bucket, index) => <div key={`${bucket.label}-${index}`} className="flex h-full min-w-5 flex-1 flex-col items-center justify-end gap-2">
            <div className="flex h-[150px] w-full items-end justify-center gap-1" title={`${bucket.label}: ${chartLegend[0]} ${bucket.primary}, ${chartLegend[1]} ${bucket.secondary}${kind === "users" ? `, ${chartLegend[2]} ${bucket.tertiary}` : ""}`}>
              <span className="w-2.5 rounded-t bg-rose-500 sm:w-4" style={{ height: `${Math.max(2, bucket.primary / maxChartValue * 100)}%` }}/>
              <span className="w-2.5 rounded-t bg-blue-500 sm:w-4" style={{ height: `${Math.max(2, bucket.secondary / maxChartValue * 100)}%` }}/>
              {kind === "users" && <span className="w-2.5 rounded-t bg-amber-500 sm:w-4" style={{ height: `${Math.max(2, bucket.tertiary / maxChartValue * 100)}%` }} />}
            </div>
            <span className="whitespace-nowrap text-[9px] text-slate-400">{bucket.label}</span>
          </div>)}
        </div> : <p className="py-12 text-center text-sm text-slate-400">조회 기간에 기록된 활동이 없습니다.</p>}
      </div>
      {kind === "users" && <p className="mt-3 text-[11px] text-slate-400">일시 정지 수치는 해당 날짜에 시작한 목표 가운데 현재 일시 정지 상태인 건수입니다.</p>}
    </section>

    {kind === "users" && <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4"><div><h2 className="text-sm font-bold text-slate-900">참여율이 낮거나 활동이 줄어든 크루</h2><p className="mt-1 text-xs text-slate-500">참여율 50% 미만 또는 직전 기간 대비 10%p 이상 감소한 크루입니다.</p></div><Link href="/crews/inactive" className="text-xs font-semibold text-blue-700">비활성 크루 보기 <ArrowUpRight size={13} className="inline"/></Link></div>
      {data?.lowParticipationCrews.length ? <div className="divide-y divide-slate-100">{data.lowParticipationCrews.slice(0, 10).map((crew) => <Link key={crew.crewId} href={`/crews/${crew.crewId}`} className="flex flex-wrap items-center gap-3 px-5 py-3 hover:bg-slate-50"><span className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-800">{crew.crewName}</span><span className="text-xs text-slate-500">참여 {crew.activeMembers}/{crew.currentMembers}명 · 직전 {crew.previousActiveMembers}명</span><strong className={`w-16 text-right text-sm ${crew.participationRate < 25 ? "text-rose-700" : "text-slate-700"}`}>{crew.participationRate}%</strong><span className={`w-16 text-right text-xs font-semibold ${crew.participationChangePercentagePoints < 0 ? "text-rose-700" : "text-emerald-700"}`}>{crew.participationChangePercentagePoints > 0 ? "+" : ""}{crew.participationChangePercentagePoints}%p</span><ArrowUpRight size={14} className="text-slate-400"/></Link>)}</div> : <p className="p-8 text-center text-sm text-slate-400">조건에 해당하는 크루가 없습니다.</p>}
      <p className="border-t border-slate-100 px-5 py-3 text-[11px] text-slate-400">현재 가입한 크루원과 해당 크루 목표의 체크인을 기준으로 집계합니다.</p>
    </section>}

    {kind === "reports" && <section className="grid gap-5 xl:grid-cols-2">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="mb-3 flex items-center justify-between"><h2 className="text-sm font-bold text-slate-900">신고 유형</h2><Link href="/inbox" className="text-xs font-semibold text-blue-700">처리함 <ArrowUpRight size={13} className="inline"/></Link></div>{data?.reportCategories.length ? <div className="space-y-3">{data.reportCategories.map((item) => <div key={item.type} className="flex items-center gap-3"><span className="w-20 text-xs text-slate-600">{reportTypeLabel(item.type)}</span><span className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100"><i className="block h-full rounded-full bg-rose-500" style={{ width: `${Math.max(4, item.count / Math.max(1, data.summary.reports) * 100)}%` }}/></span><strong className="w-8 text-right text-xs text-slate-700">{item.count}</strong></div>)}</div> : <p className="py-8 text-center text-sm text-slate-400">기간 내 신고가 없습니다.</p>}</div>
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><h2 className="text-sm font-bold text-slate-900">운영 지표 해석</h2><ul className="mt-3 space-y-2 text-xs leading-5 text-slate-500"><li>목표 완료율은 선택 기간에 시작한 목표 중 현재 완료 상태인 비율입니다.</li><li>일시 정지 목표와 기한 초과 목표는 현재 상태를 기준으로 집계합니다.</li><li>신고 처리 시간은 신고가 처음 완료 상태로 바뀐 시각까지 계산합니다. 이전에 완료된 신고는 완료 시각이 없어 평균에서 제외합니다.</li><li>회원 요청은 탈퇴와 데이터 내보내기 요청을 합산합니다.</li></ul><Link href="/users/requests" className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-blue-700">회원 요청 확인 <ArrowUpRight size={13}/></Link></div>
    </section>}
  </div>;
}

function chartValues(kind: Kind, item: AdminStatsAnalytics["dailyTrend"][number]) {
  if (kind === "users") return { primary: item.goalsStarted, secondary: item.goalsCompleted, tertiary: item.pausedGoals };
  if (kind === "checkins") return { primary: item.checkins, secondary: item.activeMembers, tertiary: 0 };
  return { primary: item.reports, secondary: item.dataRequests, tertiary: 0 };
}

function reportTypeLabel(type: string) {
  const labels: Record<string, string> = { CHECKIN: "체크인", USER: "회원", CREW: "크루", GOAL: "목표", OTHER: "기타", 기타: "기타" };
  return labels[type] ?? type;
}
