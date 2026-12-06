import apiClient from './api';
import {
    AiConsent, AnswerEvidence, AnswerVerdict, Briefing, CoachMemory, CoachStyle, DailyCondition, Forecast, MemoryProfile, Retro, RetroChange, RetroResult, Situation, SituationType, WhatIf, WhatIfPlan,
} from '@/types/coach';

const coachService = {
    // 오늘의 브리핑. 서버가 하루 한 건을 저장하고, 컨디션 등이 바뀌면 다시 계산한다
    getForecast: async (goalId: number): Promise<Forecast> => {
        const response = await apiClient.get(`/coach/forecast/${goalId}`);
        return response.data.data;
    },

    getWhatIf: async (): Promise<WhatIf> => {
        const response = await apiClient.get('/coach/what-if');
        return response.data.data;
    },

    // 지우기는 다른 기억과 같이 deleteMemory
    addWhatIf: async (when: string, then: string, reason?: string | null): Promise<WhatIfPlan> => {
        const response = await apiClient.post('/coach/what-if', { when, then, reason: reason ?? null });
        return response.data.data;
    },

    getRetro: async (): Promise<Retro> => {
        const response = await apiClient.get('/coach/retrospect');
        return response.data.data;
    },

    submitRetro: async (body: { best: string | null; hard: string | null; reason: string | null; change: RetroChange }): Promise<RetroResult> => {
        const response = await apiClient.post('/coach/retrospect', body);
        return response.data.data;
    },

    getTodayBriefing: async (): Promise<Briefing> => {
        const response = await apiClient.post('/coach/briefing/today');
        return response.data.data;
    },

    getBriefingHistory: async (days = 14): Promise<Briefing[]> => {
        const response = await apiClient.get('/coach/briefings', { params: { days } });
        return response.data.data ?? [];
    },

    // 아직 입력하지 않았으면 null
    getTodayCondition: async (): Promise<DailyCondition | null> => {
        const response = await apiClient.get('/coach/condition/today');
        return response.data.data ?? null;
    },

    saveTodayCondition: async (score: number, note?: string | null): Promise<DailyCondition> => {
        const response = await apiClient.put('/coach/condition/today', { score, note: note || null });
        return response.data.data;
    },

    // 진행 중이거나 예정인 상황 모드
    getSituations: async (): Promise<Situation[]> => {
        const response = await apiClient.get('/coach/situations');
        return response.data.data ?? [];
    },

    addSituation: async (type: SituationType, endDate: string, note?: string | null): Promise<Situation> => {
        const response = await apiClient.post('/coach/situations', { type, endDate, note: note || null });
        return response.data.data;
    },

    endSituation: async (situationId: number): Promise<void> => {
        await apiClient.delete(`/coach/situations/${situationId}`);
    },

    getStyle: async (): Promise<CoachStyle> => {
        const response = await apiClient.get('/users/context/coach-style');
        return response.data.data.style;
    },

    setStyle: async (style: CoachStyle): Promise<CoachStyle> => {
        const response = await apiClient.put('/users/context/coach-style', { style });
        return response.data.data.style;
    },

    getConsent: async (): Promise<AiConsent> => {
        const response = await apiClient.get('/users/me/ai-consent');
        return response.data.data;
    },

    setConsent: async (trainingConsent: boolean): Promise<AiConsent> => {
        const response = await apiClient.put('/users/me/ai-consent', { trainingConsent });
        return response.data.data;
    },

    setChatLearning: async (chatLearning: boolean): Promise<AiConsent> => {
        const response = await apiClient.put('/users/me/ai-consent', { chatLearning });
        return response.data.data;
    },

    // 체키가 아는 나
    getMemoryProfile: async (): Promise<MemoryProfile> => {
        const response = await apiClient.get('/coach/memories');
        return response.data.data;
    },

    refreshMemories: async (): Promise<MemoryProfile> => {
        const response = await apiClient.post('/coach/memories/refresh');
        return response.data.data;
    },

    // 체키에게 알려주기. validUntil 을 비우면 계속 기억한다
    addNote: async (statement: string, validUntil?: string | null): Promise<CoachMemory> => {
        const response = await apiClient.post('/coach/memories', { statement, validUntil: validUntil ?? null });
        return response.data.data;
    },

    judgeMemory: async (memoryId: number, verdict: 'CONFIRM' | 'REJECT'): Promise<CoachMemory> => {
        const response = await apiClient.post(`/coach/memories/${memoryId}/verdict`, { verdict });
        return response.data.data;
    },

    deleteMemory: async (memoryId: number): Promise<void> => {
        await apiClient.delete(`/coach/memories/${memoryId}`);
    },

    // 왜 이걸 추천했나
    getAnswerEvidence: async (eventId: number): Promise<AnswerEvidence> => {
        const response = await apiClient.get(`/coach/answers/${eventId}/evidence`);
        return response.data.data;
    },

    // 반영한 내용 문장을 돌려준다
    sendAnswerFeedback: async (
        eventId: number,
        body: { verdict: AnswerVerdict; memoryId?: number; reason?: string; remember?: boolean },
    ): Promise<string[]> => {
        const response = await apiClient.post(`/coach/answers/${eventId}/feedback`, body);
        return response.data.data?.applied ?? [];
    },
};

/** 서버가 알려 준 이유가 있으면 그대로, 없으면 기본 문장 */
export const errorMessage = (e: any, fallback = '저장하지 못했어요. 잠시 뒤 다시 시도해 주세요.'): string =>
    e?.response?.data?.message ?? fallback;

export default coachService;
