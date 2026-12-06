export type MessageRole = 'ai' | 'user';

export interface ChatMessage {
    id: string;
    role: MessageRole;
    content: string;
    quickReplies?: string[];
    /** 이 답변의 AI 호출 기록. 근거 보기와 의견 남기기에 쓴다 */
    eventId?: number;
}

export interface ChatMessageDto {
    id: number;
    role: 'ai' | 'user';
    content: string;
    quickReplies?: string[];
    createdAt: string;
}

export interface AIChatSessionResponse {
    sessionId: number;
    messages: ChatMessageDto[];
}

export interface AIChatRequest {
    message: string;
}

export interface AIChatResponse {
    sessionId: number;
    userMessage: ChatMessageDto;
    aiMessage: ChatMessageDto;
    evidence?: { text: string; layer: string; memoryId?: number | null }[];
    eventId?: number | null;
}