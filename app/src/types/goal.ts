
export interface CreateGoalRequest {
    title: string;
    description?: string;
    category?: string;
    userContext?: string;
    lifestyle?: string;
    availableTime?: string;
    hardTime?: string;
    experienceLevel?: string;
    pastAttempt?: string;
    motivation?: string;
    extraNote?: string;
    startDate: string;
    targetDate: string;
}

export interface GoalValidationRequest {
    title: string;
    startDate?: string;
    targetDate?: string;
    userContext?: string;
}

export interface PrincipleCheck {
    key: string;
    label: string;
    passed: boolean;
    reason: string;
}

export interface RefinedGoal {
    title: string;
    metric?: string;
    unit?: string;
    targetValue?: number;
    currentValue?: number;
    durationDays?: number;
    rationale?: string;
}

export interface GoalValidationResponse {
    valid?: boolean;
    isValid?: boolean;
    score: number;
    principleChecks: PrincipleCheck[];
    refinedGoal?: RefinedGoal;
    clarifyingQuestion?: string;
}

export type ActionKind = 'EXECUTION' | 'MEASUREMENT';
export type TaskStatus = 'PENDING' | 'COMPLETED' | 'SKIPPED' | 'MISSED';

export type VerificationMethod =
    | 'CHECK_ONLY'
    | 'TEXT_ONLY'
    | 'PHOTO_ONLY'
    | 'PHOTO_TEXT'
    | 'NUMERIC_ONLY'
    | 'NUMERIC_PHOTO'
    | string;

export const GOAL_TYPE_INFO: Record<string, { icon: string; label: string }> = {
    TYPE_A: { icon: 'flag', label: '수치 도달형' },
    TYPE_B: { icon: 'bar-chart', label: '누적 산출형' },
    TYPE_C: { icon: 'hammer', label: '프로젝트 완성형' },
    TYPE_D: { icon: 'flame', label: '습관 지속형' },
};

export interface GoalResponse {
    goalId: number;
    goalType: 'TYPE_A' | 'TYPE_B' | 'TYPE_C' | 'TYPE_D';
    title: string;
    description?: string;
    category?: string | null;
    raceCourse: string;
    status: 'GOAL_ACTIVE' | 'PAUSED' | 'COMPLETED' | 'DELETED';
    completionRate: number;
    checkInRate?: number;
    actionCompletionRate?: number;
    outcomeProgressRate?: number;
    typeSpecificData: Record<string, any>;
    startDate: string;
    targetDate: string;
    progressMessage: string;
    daysRemaining: number;
    dDayLabel?: string;
    createdAt: string;
    crewId?: number;
    crewName?: string;
}

export interface ActionResponse {
    actionId: number;
    goalId: number;
    userId?: number;
    title: string;
    description: string;
    verificationGuide: string;
    recurrenceRule: string;
    difficultyLevel: number;
    currentStreak: number;
    successfulCheckins: number;
    totalCheckins?: number;
    completionRate: number;
    status: string;
    nextCheckinDue?: string;
    createdAt?: string;
    kind?: ActionKind;
    verificationMethod?: VerificationMethod;
    sequenceOrder?: number;
    milestoneName?: string;
    rationale?: string;
}

export interface CandidateAction {
    actionId: number;
    sequenceOrder: number;
    title: string;
    description: string;
    verificationGuide: string;
    recurrenceRule?: string;
    difficultyLevel?: number;
    kind?: ActionKind;
    verificationMethod?: VerificationMethod;
}

export interface CandidateGroup {
    candidateGroupId: number;
    setIndex: number;
    theme: string;
    description: string;
    actions: CandidateAction[];
    /** 이 후보들을 만든 AI 호출 기록. 기본 후보면 없음 */
    eventId?: number | null;
}

export interface CheckInRequest {
    valueReported?: number;
    note?: string;
    proofImageUrl?: string;
}

export interface CheckInResponse {
    checkInId: number;
    taskId: number;
    actionTitle: string;
    actionKind: 'EXECUTION' | 'MEASUREMENT';
    aiFeedback: string;
    currentStreak: number;
    distanceEarned: number;
    goalCompletionRate: number;
    expGained: number;
    totalExp: number;
    isVehicleUpgraded: boolean;
    newVehicleLevel: number;
    newVehicleName: string;
    /** 오늘 남은 할 일 수 — 0 이면 오늘 몫 완주 */
    remainingTodayTasks?: number;
    paceDown?: boolean;
}

export interface TodayAction {
    actionId: number;
    goalId: number;
    goalTitle: string;
    actionTitle: string;
    verificationGuide: string;
    currentStreak: number;
    isDoneToday: boolean;
    difficultyLevel: number;
}

export interface TodayTask {
    goalTitle?: string;
    taskId: number;
    actionId: number;
    goalId: number;
    title: string;
    description?: string;
    actionKind: 'EXECUTION' | 'MEASUREMENT';
    verificationMethod:
        | 'CHECK_ONLY'
        | 'TEXT_ONLY'
        | 'PHOTO_ONLY'
        | 'PHOTO_TEXT'
        | 'NUMERIC_ONLY'
        | 'NUMERIC_PHOTO';
    status: 'PENDING' | 'COMPLETED' | 'SKIPPED' | 'MISSED';
    nextCheckinDue?: string;
    sequenceOrder?: number;
    milestoneName?: string;
    rationale?: string;
}

export interface DailyInspirationResponse {
    quote: string;
    author: string;
    aiAdvice: string;
}

export interface DashboardResponse {
    userId: number;
    username: string;
    nickname: string;
    vehicleName: string;
    vehicleLevel: number;
    totalDistance: number;
    currentStreak: number;
    /** 최장 연속 기록 — 감독관 아이템 해금 기준 */
    longestStreak?: number;
    energy: number;
    activeGoals: GoalResponse[];
    todayTasks: TodayTask[];
    todayCompletedCount: number;
    todayTotalCount: number;
    dailyInspiration?: DailyInspirationResponse;
}

export interface CheckInHistory {
    checkInId: number;
    checkinDate: string;
    note?: string;
    proofImageUrl?: string;
    aiFeedback?: string;
    status: string;
    valueReported?: number;
    distanceEarned: number;
}

export interface ActionDetail {
    actionId: number;
    goalId: number;
    goalTitle: string;
    title: string;
    description: string;
    verificationGuide: string;
    recurrenceRule: string;
    difficultyLevel: number;
    status: string;
    currentStreak: number;
    successfulCheckins: number;
    totalCheckins: number;
    completionRate: number;
    nextCheckinDue: string;
    isDoneToday: boolean;
    /** 오늘 체크인할 할 일 ID — 오늘 할 일이 없거나 이미 끝냈으면 null */
    todayTaskId?: number | null;
    checkInHistory: CheckInHistory[];
    sequenceOrder?: number;
    milestoneName?: string;
    rationale?: string;
}

export interface AIRecommendationResponse {
    recommendationId: number;
    interventionId: number;
    recommendedTitle: string;
    recommendedDescription: string;
    recommendedRecurrenceRule: string;
    aiReasoning: string;
    status: 'PENDING' | 'APPROVED' | 'REJECTED';
    analysisContent: string;
    triggerReason: string;
    originalGoalId: number;
    originalActionId: number;
    createdAt: string;
    // 이 제안을 만든 AI 호출 기록. 있으면 쓴 근거를 볼 수 있다
    eventId?: number | null;
}

export interface CheckInFeedItem {
    checkInId: number;
    taskId?: number;
    actionId?: number;
    goalId?: number;
    goalTitle?: string;
    actionTitle: string;
    actionKind: 'EXECUTION' | 'MEASUREMENT';
    checkinDate: string;
    checkinTime: string;
    note?: string;
    proofImageUrl?: string;
    aiFeedback?: string;
    /** 피드백을 만든 AI 호출 기록. 근거 보기에 쓴다 */
    eventId?: number | null;
    status: string;
    valueReported?: number;
    distanceEarned: number;
}

export interface GoalFeedResponse {
    goalId: number;
    crewId?: number | null;
    crewName?: string | null;
    goalTitle: string;
    goalType?: string;
    status?: string;
    completionRate: number;
    checkInRate?: number;
    targetDate?: string;
    startDate?: string;
    daysRemaining: number;
    progressMessage?: string;
    totalFeedCount: number;
    currentStreak: number;
    consecutiveFailures?: number;
    feedItems: CheckInFeedItem[];
}

export interface GoalDayTaskItem {
    taskId: number;
    actionId?: number | null;
    title: string;
    description?: string;
    actionKind?: string | null;
    verificationMethod?: string | null;
    status: 'PENDING' | 'COMPLETED' | 'MISSED' | string;
    hasCheckIn?: boolean;
    checkInId?: number | null;
    checkInNote?: string | null;
    distanceEarned?: number | null;
    checkInStatus?: string | null;
    valueReported?: number | null;
}

export interface GoalDayTasksResponse {
    goalId: number;
    goalTitle: string;
    date: string;
    totalTaskCount: number;
    completedTaskCount: number;
    missedTaskCount: number;
    pendingTaskCount: number;
    tasks: GoalDayTaskItem[];
}

export interface GoalCheckinsResponse {
    goalId: number;
    goalTitle: string;
    goalType: string;
    completionRate: number;
    daysRemaining: number;
    progressMessage: string;
    todayCompletedCount: number;
    todayTotalCount: number;
    todayTasks: TodayTask[];
    recentCheckins: CheckInFeedItem[];
}

export type HeatmapLevel = 'NONE' | 'LOW' | 'MID' | 'HIGH' | 'FUTURE';

export interface GoalHeatmapDay {
    date: string;
    totalTaskCount: number;
    completedTaskCount: number;
    completionRate: number;
    level: HeatmapLevel;
    future: boolean;
}

export interface GoalHeatmapResponse {
    goalId: number;
    goalTitle: string;
    startDate: string;
    endDate: string;
    totalDays: number;
    completedDays: number;
    days: GoalHeatmapDay[];
}

export interface AIDesignHistoryItem {
    id: number;
    goalId: number;
    completionRateAtTime: number;
    triggerReason: string;
    failureSummary: string;
    designReason: string;
    createdAt: string;
}

export interface GoalAIHistoryResponse {
    goalId: number;
    items: AIDesignHistoryItem[];
}

export interface RaceResultReport {
    reportId: number;
    goalId: number;
    goalTitle: string;
    goalType: string;
    finalCompletionRate: number;
    totalCheckins: number;
    successfulCheckins: number;
    longestStreak: number;
    totalDays: number;
    activeDays: number;
    aiRedesignCount: number;
    topFailureReasons: string[];
    nextActionRecommendation: string;
    encouragementMessage: string;
    status: 'COMPLETED' | 'FAILED' | 'PARTIAL';
    createdAt: string;
}
