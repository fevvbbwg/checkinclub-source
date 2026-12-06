import { useEffect, useRef, useState } from 'react';
import { Alert, type ScrollViewInstance } from 'react-native';
import aiChatService from '@services/aiChatService';
import {
    AIChatResponse,
    AIChatSessionResponse,
    ChatMessage,
    ChatMessageDto,
} from '@/types/aiChat';

// 서버로 보낼 때 붙이는 지시문. 저장된 기록을 다시 불러오면 이 줄까지
// 말풍선에 그대로 보여서, 화면에 올리기 전에 떼어낸다.
const LANGUAGE_HINT = '반드시 한국어로만 답변해줘.';

const stripLanguageHint = (text: string) =>
    text.replace(new RegExp(`\\s*${LANGUAGE_HINT}\\s*$`), '').trimEnd();

const mapMessageDtoToChatMessage = (message: ChatMessageDto): ChatMessage => ({
    id: String(message.id),
    role: String(message.role).toLowerCase() === 'ai' ? 'ai' : 'user',
    content: stripLanguageHint(message.content ?? ''),
    quickReplies: message.quickReplies ?? [],
});

export const useAIChatting = () => {
    const [sessionId, setSessionId] = useState<number | null>(null);
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [input, setInput] = useState('');
    const [loading, setLoading] = useState(false);
    const [initialLoading, setInitialLoading] = useState(true);

    const scrollRef = useRef<ScrollViewInstance>(null);

    const scrollToBottom = () => {
        setTimeout(() => {
            scrollRef.current?.scrollToEnd({ animated: true });
        }, 120);
    };

    const loadSession = async () => {
        try {
            setInitialLoading(true);

            const data: AIChatSessionResponse = await aiChatService.createOrGetSession();
            console.log('Ai 채팅 세션 응답 ! -> ', data);

            if (!data || typeof data !== 'object') {
                throw new Error('세션 응답 형식이 올바르지 않아요.');
            }

            setSessionId(data.sessionId);
            setMessages((data.messages ?? []).map(mapMessageDtoToChatMessage));

            setTimeout(() => {
                scrollToBottom();
            }, 150);
        } catch (error: any) {
            console.log('AI chat session error', error?.response?.data || error);

            const msg =
                error?.response?.data?.message ||
                error?.message ||
                'AI 채팅방을 불러오지 못했어요.';

            Alert.alert('오류', msg);
        } finally {
            setInitialLoading(false);
        }
    };

    useEffect(() => {
        loadSession();
    }, []);

    const sendMessage = async (text: string) => {
        const trimmed = text.trim();

        if (!trimmed || loading || !sessionId) return;

        const optimisticUserMessage: ChatMessage = {
            id: `temp-${Date.now()}`,
            role: 'user',
            content: trimmed,
        };

        setMessages(prev => [...prev, optimisticUserMessage]);
        setInput('');
        setLoading(true);
        scrollToBottom();

        try {
            const finalMessage = `${trimmed}\n\n${LANGUAGE_HINT}`;

            const data: AIChatResponse = await aiChatService.sendMessage(sessionId, finalMessage);
            console.log('Ai 채팅 응답 ! -> ', data);

            if (!data?.userMessage || !data?.aiMessage) {
                throw new Error('AI 응답 형식이 올바르지 않아요.');
            }

            const realUserMessage = {
                ...mapMessageDtoToChatMessage(data.userMessage),
                content: trimmed,
            };

            const aiMessage = { ...mapMessageDtoToChatMessage(data.aiMessage), eventId: data.eventId ?? undefined };

            setMessages(prev => {
                const withoutTemp = prev.filter(msg => msg.id !== optimisticUserMessage.id);
                return [...withoutTemp, realUserMessage, aiMessage];
            });

            scrollToBottom();
        } catch (error: any) {
            console.log('AI message error', error?.response?.data || error);

            setMessages(prev =>
                prev.filter(msg => msg.id !== optimisticUserMessage.id)
            );

            const msg =
                error?.response?.data?.message ||
                error?.message ||
                'AI 응답을 불러오지 못했어요.';

            Alert.alert('오류', msg);
        } finally {
            setLoading(false);
        }
    };

    const handleQuickReply = (reply: string) => {
        sendMessage(reply);
    };

    return {
        sessionId,
        messages,
        input,
        setInput,
        loading,
        initialLoading,
        scrollRef,
        sendMessage,
        handleQuickReply,
        reloadSession: loadSession,
    };
};