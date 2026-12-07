import { ActionDetail, ActionResponse, CandidateGroup } from '../types/goal';
import apiClient from './api';

const actionService = {

    generateActions: async (goalId: number): Promise<ActionResponse[]> => {
        const response = await apiClient.post(`/actions/${goalId}/actions/generate`);
        return response.data.data;
    },
    getActionsByGoal: async (goalId: number): Promise<ActionResponse[]> => {
        const response = await apiClient.get(`/actions/${goalId}/actions`);
        return response.data.data;
    },
    getActionDetail: async (actionId: number): Promise<ActionDetail> => {
        const response = await apiClient.get(`/actions/${actionId}/detail`);
        return response.data.data;
    },
    designCourse: async (goalId: number, surveyData: any): Promise<ActionResponse[]> => {
        const response = await apiClient.post(`/goals/${goalId}/design-course`, surveyData);
        return response.data.data;
    },
    designCrewCourse: async (crewId: number, surveyData: any): Promise<ActionResponse[]> => {
        const response = await apiClient.post(`/goals/crew/${crewId}/design-course`, surveyData);
        return response.data.data;
    },
    requestRedesign: async (goalId: number): Promise<void> => {
        await apiClient.post(`/goals/${goalId}/redesign`);
    },
    updateAction: async (
        actionId: number,
        data: { title: string; description?: string; verificationGuide?: string }
    ): Promise<void> => {
        await apiClient.patch(`/actions/${actionId}`, data);
    },
    generateCandidates: async (goalId: number, userContext?: string): Promise<CandidateGroup[]> => {
        const response = await apiClient.post(
            `/actions/${goalId}/actions/generate-candidates`,
            null,
            { params: userContext ? { userContext } : undefined, timeout: 120000 }
        );
        return response.data.data;
    },
    getCandidates: async (goalId: number): Promise<CandidateGroup[]> => {
        const response = await apiClient.get(`/actions/${goalId}/actions/candidates`);
        return response.data.data;
    },
    selectCandidates: async (goalId: number, candidateGroupId: number): Promise<ActionResponse[]> => {
        const response = await apiClient.post(`/actions/${goalId}/actions/select-candidates/${candidateGroupId}`);
        return response.data.data;
    },
    getAssessment: async (userContext: string): Promise<{ summary: string; insights: string[]; suggestion: string }> => {
        const response = await apiClient.post(`/assessment`, { userContext });
        return response.data.data;
    },
    createCustomActions: async (
        goalId: number,
        actions: {
            title: string; description?: string; verificationGuide?: string;
            recurrenceRule?: string; difficultyLevel?: number;
            kind?: string; verificationMethod?: string; milestoneName?: string;
        }[]
    ): Promise<ActionResponse[]> => {
        const response = await apiClient.post(`/actions/${goalId}/actions/custom`, { actions });
        return response.data.data;
    },
    classifyActions: async (
        goalTitle: string,
        titles: string[]
    ): Promise<{ items: ClassifiedAction[] }> => {
        const response = await apiClient.post(`/actions/classify`, { goalTitle, titles });
        return response.data.data;
    },
};

export type ClassifiedAction = {
    title: string;
    kind: 'EXECUTION' | 'MEASUREMENT';
    verificationMethod: string;
    verificationGuide: string;
    milestoneName: string;
};

export default actionService;
