import apiClient from './api';
import {AIChatResponse, AIChatSessionResponse} from "@/types/aiChat";


const aiChatService = {
    createOrGetSession: async (): Promise<AIChatSessionResponse> => {
        const response = await apiClient.post('/ai-chat/sessions');
        console.log('[AI Chat Session] response.data:', JSON.stringify(response.data));
        return response.data.data;
    },

    sendMessage: async (
        sessionId: number,
        message: string
    ): Promise<AIChatResponse> => {
        const response = await apiClient.post(`/ai-chat/sessions/${sessionId}/messages`, {
            message,
        });
        return response.data.data;
    },
};

export default aiChatService;