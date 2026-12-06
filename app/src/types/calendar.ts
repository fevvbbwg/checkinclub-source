export type CalendarConnectionStatus = 'ACTIVE' | 'ERROR' | 'REVOKED';

export type CalendarScheduleStatus = 'DRAFT' | 'PENDING' | 'PROCESSING' | 'SYNCED' | 'FAILED' | 'CANCELLED';

export interface CalendarStatus {
    connected: boolean;
    provider: string | null;
    googleEmail: string | null;
    status: CalendarConnectionStatus | null;
    lastSyncedAt: string | null;
    writeGranted: boolean;
    autoRegisterEnabled: boolean;
}

export interface CalendarSummary {
    syncedAt: string;
    rangeDays: number;
    eventCount: number;
    busyScoreThisWeek: number;
    busyScoreNextWeek: number;
    weekdayFreeSlots: Record<string, string[]>;
    dateFreeSlots: Record<string, string[]>;
    recurringBlocks: { day: string; time: string }[];
    heavyDays: string[];
    lowSignal: boolean;
}

export interface TodayPace {
    date: string;
    connected: boolean;
    heavy: boolean;
    busyMinutes: number;
    message: string | null;
}

export type ScheduleOutcome = 'UPCOMING' | 'DONE' | 'MISSED';

export interface AgendaItem {
    actionId: number;
    title: string;
    /** HH:mm (서울) */
    start: string;
    end: string;
    status: CalendarScheduleStatus;
    outcome: ScheduleOutcome;
}

export interface AgendaDay {
    date: string;
    /** 개인 일정이 있는 구간 — 일정 제목은 받지 않는다 */
    busy: { start: string; end: string }[];
    busyMinutes: number;
    heavy: boolean;
    items: AgendaItem[];
}

export interface CalendarSchedule {
    scheduleId: number;
    actionId: number;
    title: string;
    startsAt: string;
    endsAt: string;
    timeZone: string;
    status: CalendarScheduleStatus;
    lastError: string | null;
}
