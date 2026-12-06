export type ReportType = 'WEEKLY' | 'RACE' | 'CALENDAR';

export interface ReportSummary {
    reportId: number;
    type: ReportType;
    title: string;
    periodStart: string;
    periodEnd: string;
    goalId: number | null;
    /** 기록이 부족해 유형을 판정하지 못했으면 null */
    personaName: string | null;
    headline: string | null;
    completionRate: number;
    read: boolean;
    pinned: boolean;
    createdAt: string | null;
}

export interface ReportStats {
    totalTasks: number;
    completedTasks: number;
    missedTasks: number;
    skippedTasks: number;
    completionRate: number;
    prevCompletionRate: number | null;
    checkinCount: number;
    activeDays: number;
    periodDays: number;
    longestStreak: number;
    lateCount: number;
    tooHard: number;
    justRight: number;
    tooEasy: number;
}

export interface ReportDayRate { day: string; rate: number; total: number }
export interface ReportTimeBand { key: string; label: string; range: string; count: number }
export interface ReportPersona { code: string; name: string; tagline: string; description: string; traits: string[] }
export interface ReportInsight { title: string; detail: string; evidence: string }
export interface ReportGoalFit { goalId: number; title: string; goalType: string | null; typeLabel: string; rate: number; total: number }
export interface ReportPrescription { title: string; detail: string; frequency: string; timeSlot: string; focusDays: string[] }
export interface ReportRace {
    goalTitle: string;
    goalType: string;
    resultStatus: 'COMPLETED' | 'PARTIAL' | 'FAILED';
    medal: string | null;
    aiRedesignCount: number;
}

export type ProfileSource = '설문' | '캘린더' | '체크인 기록';
export interface ReportTrait { label: string; value: string; source: ProfileSource }
export interface ReportFreeWindow { day: string; time: string; source: ProfileSource; note: string }
export interface ReportProfile {
    summary: string;
    traits: ReportTrait[];
    freeWindows: ReportFreeWindow[];
    busyPercent: number | null;
    tendencies: ReportInsight[];
    calendarConnected: boolean;
    surveyDone: boolean;
}

export type PlanLevel = '여유' | '보통' | '빡빡';
export interface ReportPlanDay {
    date: string;
    day: string;
    busyMinutes: number;
    level: PlanLevel;
    freeWindow: string | null;
    focus: string;
    actions: string[];
    tip: string;
}
export interface ReportPlan {
    busyPercent: number;
    heavyCount: number;
    bestDay: string | null;
    days: ReportPlanDay[];
}

export interface ReportContent {
    enoughData: boolean;
    aiGenerated: boolean;
    stats: ReportStats;
    dayRates: ReportDayRate[];
    timeBands: ReportTimeBand[];
    persona: ReportPersona;
    headline: string;
    strengths: ReportInsight[];
    weaknesses: ReportInsight[];
    goalFits: ReportGoalFit[];
    fitSummary: string;
    prescription: ReportPrescription;
    missions: string[];
    closing: string;
    race: ReportRace | null;
    /** 이 기능 이전에 만든 리포트엔 없다 */
    profile?: ReportProfile | null;
    /** 캘린더 플랜(CALENDAR)에만 있다 */
    plan?: ReportPlan | null;
}

export interface ReportDetail {
    summary: ReportSummary;
    content: ReportContent;
    /** 문장을 쓴 AI 호출 기록. 규칙 문장만 쓴 리포트는 없음 */
    eventId?: number | null;
}
