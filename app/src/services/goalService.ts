import {
    CreateGoalRequest, GoalAIHistoryResponse, GoalCheckinsResponse, GoalDayTasksResponse,
    GoalFeedResponse, GoalHeatmapResponse, GoalResponse, GoalValidationRequest,
    GoalValidationResponse, RaceResultReport
} from '../types/goal';
import apiClient from './api';

const goalService = {

    validateGoal: async (data: GoalValidationRequest): Promise<GoalValidationResponse> => {
        const response = await apiClient.post('/goals/validate', data);
        return response.data.data;
    },

    completeGoal: async (goalId: number): Promise<void> => {
        await apiClient.patch(`/goals/${goalId}/complete`);
    },

    createGoal: async (data: CreateGoalRequest): Promise<GoalResponse> => {
        const response = await apiClient.post('/goals', data);
        return response.data.data;
    },

    getCategories: async (): Promise<string[]> => {
        const response = await apiClient.get('/goals/categories');
        return response.data.data ?? [];
    },
    getGoalHeatmap: async (goalId: number): Promise<GoalHeatmapResponse> => {
        const response = await apiClient.get(`/goals/${goalId}/heatmap`);
        return response.data.data;
    },
    getGoalFeed: async (
        goalId: number,
        filter: 'ALL' | 'EXECUTION' | 'MEASUREMENT' = 'ALL'
    ): Promise<GoalFeedResponse> => {
        const response = await apiClient.get(`/goals/${goalId}/feed`, {
            params: { filter },
        });
        return response.data.data;
    },
    async getGoalDayTasks(goalId: number, date: string): Promise<GoalDayTasksResponse> {
        const response = await apiClient.get(`/goals/${goalId}/days/${date}`);
        return response.data.data;
    },

    getMyGoals: async (includeCompleted = false): Promise<GoalResponse[]> => {
        const response = await apiClient.get('/goals/mygoals', { params: { includeCompleted } });
        return response.data.data ?? [];
    },
    getGoalCheckins: async (goalId: number): Promise<GoalCheckinsResponse> => {
        const response = await apiClient.get(`/goals/${goalId}/checkins`);
        return response.data.data;
    },

    getGoal: async (goalId: number): Promise<GoalResponse> => {
        const response = await apiClient.get(`/goals/${goalId}`);
        return response.data.data;
    },

    getMyGoalInCrew: async (crewId: number): Promise<GoalResponse> => {
        const response = await apiClient.get(`/goals/crew/${crewId}/me`);
        return response.data.data;
    },

    getGoalAIHistory: async (goalId: number): Promise<GoalAIHistoryResponse> => {
        const response = await apiClient.get(`/goals/${goalId}/ai-history`);
        return response.data.data;
    },

    // 저장된 결과만 읽는다. 아직 만들지 않았으면 null
    getRaceResult: async (goalId: number): Promise<RaceResultReport | null> => {
        const response = await apiClient.get(`/goals/${goalId}/race-result`);
        return response.data.data ?? null;
    },

    // 결과를 만든다. 이미 있으면 서버가 기존 결과를 돌려준다
    createRaceResult: async (goalId: number): Promise<RaceResultReport> => {
        const response = await apiClient.post(`/goals/${goalId}/race-result`);
        return response.data.data;
    },

    getArchivedGoals: async (): Promise<GoalResponse[]> => {
        const today = new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
        const map = new Map<number, GoalResponse>();

        try {
            const archivedRes = await apiClient.get('/goals/archived');
            const archived: GoalResponse[] = archivedRes.data.data ?? [];
            console.log('[Archive] /goals/archived ->', archived.length, '개');
            for (const g of archived) {
                if (g.status !== 'DELETED') map.set(g.goalId, g);
            }
            if (archived.length > 0) {
                return Array.from(map.values()).sort(
                    (a, b) => (b.targetDate ?? '').localeCompare(a.targetDate ?? '')
                );
            }
        } catch { }

        try {
            const homeRes = await apiClient.get('/home');
            const activeGoals: GoalResponse[] = homeRes.data.data?.activeGoals ?? [];
            console.log('[Archive] /home activeGoals ->', activeGoals.length, '개,',
                activeGoals.filter(g => g.targetDate != null && g.targetDate <= today).length, '개 만료');
            for (const g of activeGoals) {
                if (g.status !== 'DELETED' && g.targetDate != null && g.targetDate <= today) {
                    map.set(g.goalId, g);
                }
            }
        } catch {  }

        try {
            const completedRes = await apiClient.get('/goals/mygoals', { params: { includeCompleted: true } });
            const completed: GoalResponse[] = (completedRes.data.data ?? []).filter(
                (g: GoalResponse) => g.status === 'COMPLETED' || (g.targetDate != null && g.targetDate <= today)
            );
            console.log('[Archive] /goals?status=COMPLETED ->', completed.length, '개');
            for (const g of completed) {
                if (g.status !== 'DELETED') map.set(g.goalId, g);
            }
        } catch {  }

        const result = Array.from(map.values()).sort(
            (a, b) => (b.targetDate ?? '').localeCompare(a.targetDate ?? '')
        );
        console.log('[Archive] 최종 아카이브 목표 수:', result.length);
        return result;
    },
};

export default goalService;
