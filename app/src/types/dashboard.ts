export interface WeeklyCheckinDto {
    day: string | null;
    date: string | null;
    totalCount: number;
    doneCount: number;
    rate: number;
    label: string;
}

export interface PatternDto {
    bestDay: string;
    bestTime: string;
    worstDay: string;
    worstTime: string;
    bestTimeRange: string;
    worstTimeRange: string;
    recentTwoWeekRate: number;
    failPatternCount: number;
}

export interface GoalRateDto {
    goalId: number;
    title: string;
    rate: number;
    goalType: 'TYPE_A' | 'TYPE_B' | 'TYPE_C' | 'TYPE_D' | null;
}

export interface DashboardAnalysisResponse {
    currentStreak: number;
    bestStreak: number;
    weekSuccessRate: number;
    totalCheckins: number;
    successCount: number;
    failCount: number;
    lateCount: number;
    totalDistance: number;
    recentComment: string;

    weeklyData: WeeklyCheckinDto[];
    monthlyData: WeeklyCheckinDto[];

    pattern: PatternDto;
    goalRates: GoalRateDto[];
    heatmap: boolean[][];

    aiGoodPoint: string;
    aiBadPoint: string;
    aiStrategy: string;

    // 🚀 차량 성장 통합을 위해 추가된 필드
    vehicleLevel?: number;
    vehicleName?: string;
    exp?: number;
}