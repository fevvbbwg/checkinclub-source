export type BriefingPick = {
    taskId: number;
    title: string;
    goalTitle?: string | null;
    rationale?: string | null;
    estimatedMinutes?: number | null;
};

export type BriefingReason = {
    title: string;
    body: string;
    evidence: string;
    source: string;
};

export type Briefing = {
    date: string;
    headline: string;
    pendingCount: number;
    pickLimit: number;
    picks: BriefingPick[];
    reasons: BriefingReason[];
    advice: string;
    aiGenerated: boolean;
    conditionScore?: number | null;
    situations: { type: string; label: string; endDate: string }[];
    calendarConnected: boolean;
    heavyDay: boolean;
    busyMinutes: number;
    currentStreak: number;
    eventId?: number | null;
};

export type DailyCondition = { date: string; score: number; note?: string | null };

export type SituationType = 'EXAM' | 'BUSY' | 'TRAVEL' | 'REST' | 'OTHER';

export type Situation = {
    situationId: number;
    type: SituationType;
    label: string;
    startDate: string;
    endDate: string;
    note?: string | null;
    active: boolean;
};

export type CoachStyle = 'WARM' | 'FIRM' | 'DATA';

export type AiConsent = { trainingConsent: boolean; consentedAt?: string | null; chatLearning: boolean };

export type CoachMemory = {
    memoryId: number;
    kind: string;
    statement: string;
    confidence: number;
    source: 'CHECKIN_AGG' | 'USER_STATED' | 'AI_EXTRACT';
    status: 'ACTIVE' | 'CANDIDATE' | 'WEAK' | 'DISCARDED';
    lastSeen: string;
    validUntil?: string | null;
    userVerdict?: 'CONFIRMED' | 'REJECTED' | null;
    evidence?: { mentions?: number } & Record<string, unknown> | null;
};

export type MemoryProfile = {
    survey: string[];
    surveyAnswered: number;
    surveyTotal: number;
    checkinCount: number;
    facts: CoachMemory[];
    notes: CoachMemory[];
};

export type AnswerEvidence = {
    eventId: number;
    purpose: 'CHAT' | 'BRIEFING' | 'REDESIGN' | 'REPORT' | 'GOAL_DESIGN' | 'FORECAST' | 'WHAT_IF';
    createdAt: string;
    question?: string | null;
    lines: string[];
    memories: CoachMemory[];
};

export type AnswerVerdict =
    | 'HELPFUL' | 'TIME_MISMATCH' | 'TOO_MANY' | 'TOO_FEW' | 'SITUATION_DIFFERENT' | 'TONE' | 'WRONG_EVIDENCE';

export type ForecastStatus = 'ON_TRACK' | 'BEHIND' | 'DONE' | 'NOT_ENOUGH' | 'ENDED' | 'UNSUPPORTED';

/** 완주 전망. 숫자는 모두 규칙 계산이고 advice 만 AI 문장 */
export interface Forecast {
    goalId: number;
    goalTitle: string;
    targetDate: string;
    status: ForecastStatus;
    metric: string | null;
    unit: string;
    current: number | null;
    target: number | null;
    projected: number | null;
    pacePerWeek: number | null;
    neededPerWeek: number | null;
    daysLeft: number;
    levers: { title: string; note: string; tag: 'POSSIBLE' | 'STRETCH' | 'OPTION' }[];
    missing: string | null;
    advice: string;
    aiGenerated: boolean;
    eventId: number | null;
}

/** 만약 플랜. plans 는 사용자가 정한 것, suggestions 는 아직 정하지 않은 이유에 대한 제안 */
export interface WhatIfPlan {
    memoryId: number;
    reason: string | null;
    when: string;
    then: string;
}

export interface WhatIf {
    reasons: { reason: string; count: number }[];
    plans: WhatIfPlan[];
    suggestions: { reason: string; count: number; when: string; then: string }[];
    aiGenerated: boolean;
    eventId: number | null;
}

export type RetroChange = 'KEEP' | 'REDUCE' | 'MOVE';

export interface RetroResult {
    memoryId: number;
    statement: string;
    lines: { key: RetroChange; label: string; text: string }[];
    situationAdded: boolean;
}

export interface Retro {
    periodStart: string;
    periodEnd: string;
    title: string;
    checkinCount: number;
    completed: number;
    total: number;
    bestOptions: string[];
    hardOptions: string[];
    reasons: string[];
    changes: { key: RetroChange; label: string; preview: string }[];
    done: boolean;
    result: RetroResult | null;
}
