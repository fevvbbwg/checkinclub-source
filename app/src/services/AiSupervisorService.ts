import apiClient from './api';
import { AIRecommendationResponse, GoalResponse } from '../types/goal';
import { AiRecommendationRequest } from '../types/aiRecommendation';

const aiService = {
    getPendingRecommendations: async (): Promise<AIRecommendationResponse[]> => {
        const response = await apiClient.get('/ai/recommendations/pending');
        return response.data.data;
    },

    approveRecommendation: async (recommendationId: number): Promise<GoalResponse> => {
        const response = await apiClient.post(
            `/ai/recommendations/${recommendationId}/approve`
        );
        return response.data.data;
    },

    rejectRecommendation: async (recommendationId: number): Promise<void> => {
        await apiClient.post(`/ai/recommendations/${recommendationId}/reject`);
    },

    createRecommendations: async (
        payload: AiRecommendationRequest
    ): Promise<AIRecommendationResponse[]> => {
        const response = await apiClient.post('/ai/recommendations', payload);
        return response.data.data;
    },
};

export default aiService;