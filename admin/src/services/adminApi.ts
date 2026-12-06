import { API_BASE_URL, fetchApi } from "@/lib/api-client";

// 대시보드 요약 응답 타입 정의
export interface DashboardSummaryResponse {
    totalUsers: number;
    todayCheckins: number;
    activeCrews: number;
    systemLoad: number | null;
}

export interface ApiPage<T> {
    content: T[];
    totalElements: number;
    totalPages: number;
    number: number;
    size: number;
}

export interface AdminUser {
    id: number;
    username: string;
    email: string;
    nickname: string;
    role: string;
    status: string;
    testAccount: boolean;
    exp: number;
    pt: number;
    vehicleLevel: number;
    vehicleName: string;
    currentStreak: number;
    createdAt: string | null;
}

export interface AdminCrew {
    crewId: number;
    name: string;
    crewType: string;
    description: string | null;
    trackTheme: string | null;
    isPublic: boolean;
    maxMembers: number;
    currentMembersCount: number;
    coverImageUrl: string | null;
    status: string;
    endDate: string | null;
    createdAt: string | null;
}

export interface AdminCrewOverview {
  crewId: number;
  recentCheckins: number;
  activeMembers: number;
  openReports: number;
}

export interface AdminCrewMembership {
  crewId: number;
  crewName: string;
  description: string | null;
  crewGoal: string | null;
  trackTheme: string | null;
  progress: string | null;
  currentMembersCount: number;
  maxMembers: number;
  role: string | null;
  isLeader: boolean;
  status: string;
  startDate: string | null;
  recruitEndDate: string | null;
}

export interface AdminCrewDetail {
  crewId: number;
  name: string;
  description: string | null;
  status: string;
  coverImageUrl: string | null;
  crewType: string | null;
  trackTheme: string | null;
  isPublic: boolean | null;
  maxMembers: number | null;
  currentMembersCount: number | null;
  startDate: string | null;
  endDate: string | null;
  createdAt: string | null;
  members: { id: number; name: string; progress: number; isMe: boolean }[];
}

export interface AdminCrewMember {
  userId: number;
  username: string;
  nickname: string;
  profileImageUrl: string | null;
  role: string;
  joinedAt: string | null;
  courseActions: { title: string; milestoneName: string | null; sequenceOrder: number; completed: boolean; kind: string }[];
}

export interface AdminCrewNotice {
  noticeId: number;
  title: string;
  content: string;
  isPinned: boolean;
  authorId: number;
  authorNickname: string;
  createdAt: string;
  updatedAt: string;
}

export interface AdminCrewFeed {
  feedId: number;
  feedType: string;
  username: string;
  raceMessage: string;
  likesCount: number;
  commentsCount: number;
  isPinned: boolean;
}

export interface AdminCheckIn {
    checkInId: number;
    userId: number | null;
    nickname: string | null;
    goalTitle: string | null;
    crewId?: number | null;
    actionTitle: string | null;
    checkinDate: string | null;
    checkinTime: string | null;
    note: string | null;
    proofImageUrl: string | null;
    status: string | null;
    likeCount: number;
    commentCount: number;
}

export interface AdminCheckInComment {
  commentId: number;
  checkInId: number;
  userId: number;
  nickname: string;
  profileImageUrl: string | null;
  content: string;
  createdAt: string;
  updatedAt: string;
}

export interface AdminSystemStatus {
    cpuUsage: number | null;
    memoryUsage: number | null;
    uptime: string;
    tasks: { name: string; status: string; lastRun: string }[] | null;
    databaseStatus?: "UP" | "DOWN";
    sampledAt?: string;
}

export interface AdminAiStatus {
  acceptanceRate: number | null;
  acceptedCount: number;
  rejectedCount: number;
  pendingCount: number;
  recordedCalls7d: number;
  activeUsers7d: number;
  averageLatencyMs7d: number | null;
}

export interface AdminGoal {
  id: number;
  title: string | null;
  raceCourse: string | null;
  goalType: string | null;
  username: string | null;
  nickname: string | null;
  completionRate: number | null;
  status: string | null;
  isAiGenerated: boolean | null;
  startDate: string | null;
  targetDate: string | null;
}

export interface AdminRecord {
  id: number;
  recordType: string;
  title: string;
  content: string | null;
  status: string;
  priority: string;
  assignee: string | null;
  relatedId: number | null;
  actorName: string | null;
  metadata: string | null;
  createdAt: string | null;
  updatedAt: string | null;
  resolutionAt?: string | null;
}

export interface AdminRecordInput {
  type?: string;
  title?: string;
  content?: string;
  status?: string;
  priority?: string;
  assignee?: string;
  relatedId?: number;
  metadata?: string;
}

export interface AdminStatsSummary {
  totalUsers: number;
  totalCheckins: number;
  todayCheckins: number;
  activeCrews: number;
  totalGoals: number;
  activeGoals: number;
  totalReports: number;
  openReports: number;
  totalPushRequests: number;
}

export interface AdminStatsAnalytics {
  from: string;
  to: string;
  summary: {
    checkins: number;
    activeMembers: number;
    goalsStarted: number;
    goalsCompleted: number;
    cohortGoalsCompleted: number;
    cohortCompletionRate: number;
    pausedGoalsInCohort: number;
    overdueActiveGoals: number;
    reports: number;
    openReports: number;
    repeatedReportTargets: number;
    reportsWithResolutionTime: number;
    averageReportResolutionHours: number;
    dataRequests: number;
  };
  dailyTrend: {
    date: string;
    checkins: number;
    activeMembers: number;
    goalsStarted: number;
    goalsCompleted: number;
    pausedGoals: number;
    reports: number;
    dataRequests: number;
  }[];
  lowParticipationCrews: {
    crewId: number;
    crewName: string;
    currentMembers: number;
    activeMembers: number;
    participationRate: number;
    previousActiveMembers: number;
    participationChangePercentagePoints: number;
  }[];
  reportCategories: { type: string; count: number }[];
}

export interface AdminPushReadiness {
  pushEnabled: boolean;
  activeTokenRecipients: number;
  ready: boolean;
  message: string;
}

/**
 * 관리자 대시보드 요약 통계 조회
 * GET /api/admin/dashboard/summary
 */
export const getDashboardSummary = (options?: Pick<RequestInit, "headers" | "signal">) =>
    fetchApi<{ data: DashboardSummaryResponse }>("/api/admin/dashboard/summary", options)
        .then((response) => response.data);

export async function getAdminUsers(search = "", page = 0, size = 100, signal?: AbortSignal) {
    const params = new URLSearchParams({ page: String(page), size: String(size) });
    if (search.trim()) params.set("search", search.trim());
    const response = await fetchApi<{ data: ApiPage<AdminUser> }>(
        `/api/admin/users?${params.toString()}`,
        { signal },
    );
    return response.data;
}

export async function getAdminUserDetail(userId: number, signal?: AbortSignal) {
  const response = await fetchApi<{ data: AdminUser }>(`/api/admin/users/${userId}`, { signal });
  return response.data;
}

export async function getAdminUserCrews(userId: number, signal?: AbortSignal) {
  const response = await fetchApi<{ data: AdminCrewMembership[] }>(`/api/admin/users/${userId}/crews`, { signal });
  return response.data;
}

export async function getAdminUserCheckins(userId: number, page = 0, size = 20, signal?: AbortSignal) {
  const response = await fetchApi<{ data: ApiPage<AdminCheckIn> }>(`/api/admin/checkins/users/${userId}?page=${page}&size=${size}`, { signal });
  return response.data;
}

export async function getAdminCrewCheckins(crewId: number, page = 0, size = 20, signal?: AbortSignal) {
  const response = await fetchApi<{ data: ApiPage<AdminCheckIn> }>(`/api/admin/checkins/crews/${crewId}?page=${page}&size=${size}`, { signal });
  return response.data;
}

export async function getAdminCheckinDetail(checkInId: number, signal?: AbortSignal) {
  const response = await fetchApi<{ data: AdminCheckIn }>(`/api/admin/checkins/${checkInId}`, { signal });
  return response.data;
}

export async function getAdminCheckinComments(checkInId: number, signal?: AbortSignal) {
  const response = await fetchApi<{ data: AdminCheckInComment[] }>(`/api/admin/checkins/${checkInId}/comments`, { signal });
  return response.data;
}

export async function deleteAdminCheckinComment(commentId: number, reason: string) {
  return fetchApi<{ data: null }>(`/api/admin/checkins/comments/${commentId}`, { method: "DELETE", body: JSON.stringify({ reason }) });
}

export async function getAdminUserGoalHistory(userId: number, signal?: AbortSignal) {
  const response = await fetchApi<{ data: { histories: { originalGoalId: number; goalTitle: string; bestMedal: string | null; attempts: { goalId: number; attemptNumber: number; medal: string | null; checkInRate: number | null; startDate: string | null; targetDate: string | null; completionRate: number | null }[] }[] } }>(`/users/${userId}/goals/history`, { signal });
  return response.data;
}

export async function deleteAdminUser(userId: number, reason: string) {
    return fetchApi<{ data: null }>(`/api/admin/users/${userId}`, { method: "DELETE", body: JSON.stringify({ reason }) });
}

export async function getAdminUserDataExport(userId: number) {
  const response = await fetchApi<{ data: unknown }>(`/api/admin/users/${userId}/data-export`);
  return response.data;
}

export async function fulfillAdminDeletionRequest(requestId: number, reason: string) {
  const response = await fetchApi<{ data: AdminRecord }>(`/api/admin/records/${requestId}/fulfill-deletion`, { method: "DELETE", body: JSON.stringify({ reason }) });
  return response.data;
}

export async function createAdminUser(input: { username: string; email: string; nickname: string; password: string; role?: "ROLE_ADMIN" | "ROLE_ADMIN_READ_ONLY" }) {
    const response = await fetchApi<{ data: AdminUser }>("/api/admin/users", { method: "POST", body: JSON.stringify(input) });
    return response.data;
}

export async function updateAdminUserRole(userId: number, role: "ROLE_ADMIN" | "ROLE_ADMIN_READ_ONLY", reason: string) {
  const response = await fetchApi<{ data: AdminUser }>(`/api/admin/users/${userId}/role`, { method: "PATCH", body: JSON.stringify({ role, reason }) });
  return response.data;
}

export async function updateAdminTestAccount(userId: number, testAccount: boolean, reason: string) {
  const response = await fetchApi<{ data: AdminUser }>(`/api/admin/users/${userId}/test-account`, {
    method: "PATCH",
    body: JSON.stringify({ testAccount, reason }),
  });
  return response.data;
}

export async function revokeAdminSessions(userId: number, reason: string) {
  const response = await fetchApi<{ data: { username: string; currentSessionRevoked: boolean } }>(`/api/admin/users/${userId}/sessions/revoke`, {
    method: "POST",
    body: JSON.stringify({ reason }),
  });
  return response.data;
}

export async function updateAdminUserStatus(userId: number, status: "ACTIVE" | "SUSPENDED", reason: string) {
    const response = await fetchApi<{ data: AdminUser }>(`/api/admin/users/${userId}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status, reason }),
    });
    return response.data;
}

export async function adjustAdminUserRewards(userId: number, expDelta: number, ptDelta: number, reason: string) {
    const response = await fetchApi<{ data: AdminUser }>(`/api/admin/users/${userId}/rewards`, {
        method: "POST",
        body: JSON.stringify({ expDelta, ptDelta, reason }),
    });
    return response.data;
}

export async function getAdminCrews(search = "", page = 0, size = 100, signal?: AbortSignal) {
    const params = new URLSearchParams({ page: String(page), size: String(size) });
    if (search.trim()) params.set("search", search.trim());
    const response = await fetchApi<{ data: ApiPage<AdminCrew> }>(
        `/api/admin/crews?${params.toString()}`,
        { signal },
    );
    return response.data;
}

export async function getAdminCrewOverview(signal?: AbortSignal) {
  const response = await fetchApi<{ data: AdminCrewOverview[] }>("/api/admin/crews/overview", { signal });
  return response.data;
}

export async function getAdminCrewDetails(crewId: number, signal?: AbortSignal) {
  const response = await fetchApi<{ data: AdminCrewDetail }>(`/api/admin/crews/${crewId}/details`, { signal });
  return response.data;
}

export async function getAdminCrewMembers(crewId: number, signal?: AbortSignal) {
  const response = await fetchApi<{ data: AdminCrewMember[] }>(`/api/admin/crews/${crewId}/members`, { signal });
  return response.data;
}

export async function getAdminCrewNotices(crewId: number, signal?: AbortSignal) {
  const response = await fetchApi<{ data: AdminCrewNotice[] }>(`/api/admin/crews/${crewId}/notices`, { signal });
  return response.data;
}

export async function getAdminCrewFeeds(crewId: number, page = 0, size = 20, signal?: AbortSignal) {
  const response = await fetchApi<{ data: ApiPage<AdminCrewFeed> }>(`/api/admin/crews/${crewId}/feeds?page=${page}&size=${size}`, { signal });
  return response.data;
}

export async function deleteAdminCrew(crewId: number) {
    return fetchApi<{ data: null }>(`/api/admin/crews/${crewId}`, { method: "DELETE" });
}

export async function getAdminCheckins(filter = "ALL", page = 0, size = 100, signal?: AbortSignal) {
    const params = new URLSearchParams({ filter, page: String(page), size: String(size) });
    const response = await fetchApi<{ data: ApiPage<AdminCheckIn> }>(
        `/api/admin/checkins?${params.toString()}`,
        { signal },
    );
    return response.data;
}

export async function deleteAdminCheckin(checkInId: number, reason: string) {
    return fetchApi<{ data: null }>(`/api/admin/checkins/${checkInId}`, { method: "DELETE", body: JSON.stringify({ reason }) });
}

export async function getAdminSystemStatus(signal?: AbortSignal) {
    const response = await fetchApi<{ data: AdminSystemStatus }>("/api/admin/system/status", { signal });
    return response.data;
}

export async function getAdminSystemErrors(signal?: AbortSignal) {
  const response = await fetchApi<{ data: AdminRecord[] }>("/api/admin/system/errors?limit=30", { signal });
  return response.data;
}

export async function getAdminAiStatus(signal?: AbortSignal) {
    const response = await fetchApi<{ data: AdminAiStatus }>("/api/admin/ai/status", { signal });
    return response.data;
}

export function getAdminGoals(signal?: AbortSignal) {
  return fetchApi<AdminGoal[]>("/api/admin/goals", { signal });
}

export async function getAdminRecords(type: string, search = "", signal?: AbortSignal) {
  const params = new URLSearchParams({ type, size: "100" });
  if (search.trim()) params.set("search", search.trim());

  const loadPage = async (page: number) => {
    params.set("page", String(page));
    const response = await fetchApi<unknown>(`/api/admin/records?${params.toString()}`, { signal });
    const payload = typeof response === "object" && response !== null && "data" in response
      ? response.data
      : response;

    if (Array.isArray(payload)) {
      return { content: payload as AdminRecord[], totalPages: 1 };
    }

    if (typeof payload === "object" && payload !== null) {
      const pageData = payload as { content?: unknown; records?: unknown; items?: unknown; totalPages?: unknown };
      const content = Array.isArray(pageData.content)
        ? pageData.content
        : Array.isArray(pageData.records)
          ? pageData.records
          : Array.isArray(pageData.items)
            ? pageData.items
            : null;

      if (content) {
        return {
          content: content as AdminRecord[],
          totalPages: typeof pageData.totalPages === "number" ? pageData.totalPages : 1,
        };
      }
    }

    throw new Error("관리자 데이터 응답 형식을 확인할 수 없습니다.");
  };

  const firstPage = await loadPage(0);
  const records = [...firstPage.content];

  // Keep the existing list-based UI contract while requesting bounded pages.
  for (let firstPageNumber = 1; firstPageNumber < firstPage.totalPages; firstPageNumber += 4) {
    const pageNumbers = Array.from(
      { length: Math.min(4, firstPage.totalPages - firstPageNumber) },
      (_, index) => firstPageNumber + index,
    );
    const pages = await Promise.all(pageNumbers.map(loadPage));
    records.push(...pages.flatMap((page) => page.content));
  }

  return records;
}

export async function watchAdminRecordEvents(
  _type: string,
  onChange: () => void,
  signal: AbortSignal,
  onConnectionChange?: (connected: boolean) => void,
) {
  let retryDelay = 1000;
  let refreshTimer: number | undefined;
  const scheduleRefresh = () => {
    if (refreshTimer !== undefined) return;
    refreshTimer = window.setTimeout(() => {
      refreshTimer = undefined;
      if (!signal.aborted) onChange();
    }, 80);
  };
  const refreshOnReconnect = () => {
    if (document.visibilityState === "visible") scheduleRefresh();
  };
  const reconciliationTimer = window.setInterval(() => {
    if (document.visibilityState === "visible") scheduleRefresh();
  }, 30000);
  const cleanup = () => {
    window.clearTimeout(refreshTimer);
    window.clearInterval(reconciliationTimer);
    document.removeEventListener("visibilitychange", refreshOnReconnect);
  };
  signal.addEventListener("abort", cleanup, { once: true });
  document.addEventListener("visibilitychange", refreshOnReconnect);

  while (!signal.aborted) {
    try {
      const token = localStorage.getItem("accessToken");
      // Every admin view must refresh when any persisted app or admin action changes its data.
      const params = new URLSearchParams({ type: "ALL" });
      const response = await fetch(`${API_BASE_URL}/api/admin/records/events?${params}`, {
        headers: {
          Accept: "text/event-stream",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        cache: "no-store",
        signal,
      });

      if (response.status === 401) {
        onConnectionChange?.(false);
        localStorage.removeItem("accessToken");
        if (window.location.pathname !== "/login") window.location.assign("/login");
        return;
      }
      if (!response.ok || !response.body) throw new Error(`실시간 연결 오류: ${response.status}`);

      retryDelay = 1000;
      onConnectionChange?.(true);
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (!signal.aborted) {
        const { value, done } = await reader.read();
        if (done) {
          onConnectionChange?.(false);
          break;
        }
        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split(/\r?\n\r?\n/);
        buffer = events.pop() ?? "";

        for (const event of events) {
          if (/^event:\s*(record-changed|ready)\s*$/m.test(event)) scheduleRefresh();
        }
      }
    } catch {
      if (signal.aborted) return;
      onConnectionChange?.(false);
    }

    if (signal.aborted) return;
    await new Promise<void>((resolve) => {
      const onAbort = () => {
        window.clearTimeout(timeout);
        resolve();
      };
      const timeout = window.setTimeout(() => {
        signal.removeEventListener("abort", onAbort);
        resolve();
      }, retryDelay);
      signal.addEventListener("abort", onAbort, { once: true });
    });
    retryDelay = Math.min(retryDelay * 2, 10000);
  }
}

export async function createAdminRecord(input: AdminRecordInput & { type: string }) {
  const response = await fetchApi<{ data: AdminRecord }>("/api/admin/records", { method: "POST", body: JSON.stringify(input) });
  return response.data;
}

export async function updateAdminRecord(id: number, input: AdminRecordInput) {
  const response = await fetchApi<{ data: AdminRecord }>(`/api/admin/records/${id}`, { method: "PATCH", body: JSON.stringify(input) });
  return response.data;
}

export async function archiveAdminRecord(id: number) {
  const response = await fetchApi<{ data: AdminRecord }>(`/api/admin/records/${id}`, { method: "DELETE" });
  return response.data;
}

export async function getAdminStatsSummary(signal?: AbortSignal) {
  const response = await fetchApi<{ data: AdminStatsSummary }>("/api/admin/stats/summary", { signal });
  return response.data;
}

export async function getAdminStatsAnalytics(from: string, to: string, signal?: AbortSignal) {
  const params = new URLSearchParams({ from, to });
  const response = await fetchApi<{ data: AdminStatsAnalytics }>(`/api/admin/stats/operations?${params.toString()}`, { signal });
  return response.data;
}

export async function getAdminDailyCheckins(from: string, to: string, signal?: AbortSignal) {
  const params = new URLSearchParams({ from, to });
  const response = await fetchApi<{ data: { dailyTrend: { date: string; checkins: number }[] } }>(`/api/admin/stats/checkins/daily?${params}`, { signal });
  return response.data.dailyTrend;
}

export async function getAdminPushReadiness(signal?: AbortSignal) {
  const response = await fetchApi<{ data: AdminPushReadiness }>("/api/admin/push/readiness", { signal });
  return response.data;
}

export async function sendAdminPush(title: string, body: string, deepLink = "", options: {
  scope?: "ALL" | "CREW" | "USER";
  targetId?: number;
  testOnly?: boolean;
  testUserId?: number;
} = {}) {
  const response = await fetchApi<{ data: { recipientCount: number; acceptedCount: number; failedCount: number }; message: string }>("/api/admin/push/send", {
    method: "POST",
    body: JSON.stringify({ title, body, deepLink, ...options }),
  });
  return response.data;
}
