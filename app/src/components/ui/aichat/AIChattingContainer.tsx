import React, { useEffect, useRef, useState } from 'react';
import {
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { CoachTabs } from '@components/coach/CoachTabs';
import Animated, {
    FadeIn,
    FadeInDown,
    useAnimatedStyle,
    useReducedMotion,
    useSharedValue,
    withDelay,
    withRepeat,
    withSequence,
    withTiming,
    ZoomIn,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import Aura from '@components/v4/Aura';
import Press from '@components/v4/Press';
import StreamText from '@components/v4/StreamText';
import { useAIChatting } from '@hooks/aiChat/useAIChatting';
import Supervisor from '@components/supervisor/Supervisor';
import { useSupervisor } from '@/context/SupervisorContext';
import { ChatMessage } from '@/types/aiChat';
import type { SupervisorConfig } from '@components/supervisor/config';
import { Ease, L4, R4, S4, T, V4 } from '@/constants/v4';

/** 하단 플로팅 네비(64) 위로 입력창을 띄우는 높이 */
const NAV_CLEAR = 64 + 18;
/** 말풍선 옆 감독관 크기 */
const AVATAR = 36;
/** 오래된 답까지 캔버스를 그리면 무거워진다 — 최근 몇 개에만 얼굴을 붙인다 */
const AVATAR_RECENT = 20;
/** 답에 바로가기 질문이 없을 때 띄우는 질문들 */
const ASK = ['오늘 언제 하면 좋아?', '이번 주 언제가 비어?', '왜 재설계가 필요해?', '쉬어도 될까?'];

/**
 * AI 코치 · 대화. 감독관 얼굴 옆 흰 말풍선이 AI, 먹색 말풍선이 나.
 * 방금 온 답만 단어 단위로 흘러나오고, 기다리는 동안은 점 세 개가 차례로 튄다.
 */
export default function AIChattingContainer() {
    const insets = useSafeAreaInsets();
    const { supervisor } = useSupervisor();
    const {
        messages, input, setInput,
        loading, initialLoading, scrollRef,
        sendMessage, handleQuickReply,
    } = useAIChatting();
    const { draft } = useLocalSearchParams<{ draft?: string }>();

    useEffect(() => {
        if (draft) setInput(draft);
    }, [draft, setInput]);

    // 처음 불러온 기록은 그대로 보여주고, 그 뒤에 도착한 AI 답만 흘려 보낸다
    const seen = useRef<Set<string> | null>(null);
    useEffect(() => {
        if (!initialLoading && seen.current === null) {
            seen.current = new Set(messages.map((m) => m.id));
        }
    }, [initialLoading, messages]);

    const [focus, setFocus] = useState(false);
    const lastAi = [...messages].reverse().find((m) => m.role === 'ai');
    const replies = lastAi?.quickReplies?.length ? lastAi.quickReplies : ASK;
    const hasText = !!input.trim();
    const faceFrom = messages.length - AVATAR_RECENT;

    return (
        <View style={styles.root}>
            <Aura height={insets.top + 220} glow={loading} />

            <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
                <View style={[styles.bar, { paddingTop: insets.top }]}>
                    <Text style={styles.barTitle}>AI 코치</Text>
                </View>
                <View style={styles.tabs}><CoachTabs active={3} /></View>

                <ScrollView
                    ref={scrollRef}
                    style={styles.flex}
                    contentContainerStyle={styles.list}
                    showsVerticalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                >
                    {/* 서버는 진행 중인 목표와 체크인 패턴을 함께 읽고 답한다 */}
                    <View style={styles.context}>
                        <Text style={styles.contextText}>진행 중인 목표와 체크인 패턴을 보고 답해요</Text>
                        <Text style={styles.contextTag}>대화 맥락</Text>
                    </View>

                    {initialLoading ? (
                        <Animated.View entering={FadeIn.duration(240)} style={styles.calling}>
                            <Supervisor config={supervisor} size={100} mood="cheer" interactive={false} />
                            <Text style={styles.callingText}>감독관을 부르는 중이에요</Text>
                        </Animated.View>
                    ) : (
                        messages.map((msg, i) => (
                            <Message
                                key={msg.id}
                                message={msg}
                                config={supervisor}
                                face={i >= faceFrom}
                                fresh={msg.role === 'ai' && !!seen.current && !seen.current.has(msg.id)}
                            />
                        ))
                    )}

                    {loading && (
                        <Animated.View entering={FadeInDown.springify().damping(18)} style={styles.aiRow}>
                            <Supervisor config={supervisor} size={AVATAR} mood="cheer" interactive={false} />
                            <Typing />
                        </Animated.View>
                    )}
                </ScrollView>

                <View style={[styles.inputArea, { paddingBottom: Math.max(insets.bottom - 6, 12) + NAV_CLEAR }]}>
                    {!initialLoading && !loading && (
                        <ScrollView
                            horizontal
                            showsHorizontalScrollIndicator={false}
                            keyboardShouldPersistTaps="handled"
                            style={styles.sugScroll}
                            contentContainerStyle={styles.sug}
                        >
                            {replies.map((reply, i) => (
                                <Animated.View key={`${lastAi?.id ?? 'ask'}-${i}`} entering={FadeInDown.delay(120 + i * 60).springify().damping(18)}>
                                    <Press style={styles.reply} scale={0.94} haptic="select" onPress={() => handleQuickReply(reply)}>
                                        <Text style={styles.replyText}>{reply}</Text>
                                    </Press>
                                </Animated.View>
                            ))}
                        </ScrollView>
                    )}

                    <View style={[styles.inputBox, S4.card, focus && styles.inputBoxFocus]}>
                        <TextInput
                            style={styles.input}
                            placeholder="메세지 입력"
                            placeholderTextColor={V4.ink3}
                            value={input}
                            onChangeText={setInput}
                            multiline
                            maxLength={500}
                            returnKeyType="send"
                            onSubmitEditing={() => sendMessage(input)}
                            onFocus={() => setFocus(true)}
                            onBlur={() => setFocus(false)}
                        />
                        {hasText ? (
                            <Animated.View entering={ZoomIn.springify().damping(12).stiffness(260)}>
                                <Press
                                    style={[styles.send, S4.red]}
                                    scale={0.86}
                                    haptic="medium"
                                    disabled={loading}
                                    onPress={() => sendMessage(input)}
                                    accessibilityLabel="보내기"
                                >
                                    <SendFill />
                                    <Ionicons name="arrow-up" size={18} color={V4.onRed} />
                                </Press>
                            </Animated.View>
                        ) : (
                            <View style={[styles.send, styles.sendOff]}>
                                <Ionicons name="arrow-up" size={18} color={V4.ink4} />
                            </View>
                        )}
                    </View>
                </View>
            </KeyboardAvoidingView>
        </View>
    );
}

let seq = 0;

/** 보내기 버튼 바탕 — 빨강에서 산호빛으로 비스듬히 */
function SendFill() {
    const id = React.useMemo(() => `chatsend${seq++}`, []);
    return (
        <View style={[StyleSheet.absoluteFill, styles.sendFill]} pointerEvents="none">
            <Svg width="100%" height="100%">
                <Defs>
                    <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
                        <Stop offset="0" stopColor={V4.red} />
                        <Stop offset="1" stopColor={V4.coral} />
                    </LinearGradient>
                </Defs>
                <Rect width="100%" height="100%" fill={`url(#${id})`} />
            </Svg>
        </View>
    );
}

function Dot({ delay }: { delay: number }) {
    const y = useSharedValue(0);
    const reduced = useReducedMotion();
    useEffect(() => {
        if (reduced) return;
        y.value = withDelay(
            delay,
            withRepeat(
                withSequence(
                    withTiming(-4, { duration: 260, easing: Ease.out }),
                    withTiming(0, { duration: 260 }),
                    withTiming(0, { duration: 360 }),
                ),
                -1,
                false,
            ),
        );
    }, [y, delay, reduced]);
    const style = useAnimatedStyle(() => ({
        transform: [{ translateY: y.value }],
        opacity: 0.5 + 0.5 * (-y.value / 4),
    }));
    return <Animated.View style={[styles.dot, style]} />;
}

function Typing() {
    return (
        <View style={[styles.aiBubble, styles.typing]}>
            <Dot delay={0} />
            <Dot delay={150} />
            <Dot delay={300} />
        </View>
    );
}

function Message({
    message,
    config,
    face,
    fresh,
}: {
    message: ChatMessage;
    config: SupervisorConfig;
    face: boolean;
    fresh: boolean;
}) {
    if (message.role !== 'ai') {
        return (
            <Animated.View entering={FadeInDown.springify().damping(16).stiffness(220)} style={styles.userRow}>
                <View style={styles.userBubble}>
                    <Text style={styles.userText}>{message.content}</Text>
                </View>
            </Animated.View>
        );
    }

    return (
        <Animated.View entering={fresh ? FadeInDown.springify().damping(18) : undefined} style={styles.aiRow}>
            {face
                ? <Supervisor config={config} size={AVATAR} mood={fresh ? 'happy' : 'idle'} still interactive={false} />
                : <View style={styles.avatarGap} />}
            <View style={styles.aiCol}>
                <View style={styles.aiBubble}>
                    {fresh ? (
                        <StreamText text={message.content} style={styles.aiText} maxDuration={1400} />
                    ) : (
                        <Text style={styles.aiText}>{message.content.replace(/\*\*/g, '')}</Text>
                    )}
                </View>
                {message.eventId != null && (
                    <Press
                        scale={0.96}
                        onPress={() => router.push({ pathname: '/coach/answer/[eventId]', params: { eventId: String(message.eventId) } } as any)}
                        style={styles.why}
                        accessibilityLabel="왜 이렇게 답했나요"
                    >
                        <Ionicons name="sparkles" size={12} color={V4.ink3} />
                        <Text style={styles.whyText}>왜 이렇게 답했나요</Text>
                    </Press>
                )}
            </View>
        </Animated.View>
    );
}

const styles = StyleSheet.create({
    root: { flex: 1, backgroundColor: V4.page },
    flex: { flex: 1 },

    bar: { alignItems: 'center', justifyContent: 'center' },
    barTitle: { ...T.h, color: V4.ink, lineHeight: 52 },
    tabs: { paddingHorizontal: L4.pad, paddingBottom: 6 },

    list: { paddingHorizontal: L4.pad, paddingTop: 10, paddingBottom: 16, gap: 12 },

    context: {
        flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 8,
        backgroundColor: V4.surface, borderRadius: 14, borderCurve: 'continuous',
        paddingHorizontal: 12, paddingVertical: 9, marginBottom: 4,
    },
    contextText: { ...T.small, color: V4.ink, flex: 1 },
    contextTag: { ...T.caption, fontFamily: 'WantedSans-Medium', color: V4.ink3 },

    calling: { alignItems: 'center', gap: 16, paddingTop: 48 },
    callingText: { ...T.small, color: V4.ink3 },

    aiRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 6 },
    avatarGap: { width: AVATAR },
    aiCol: { flexShrink: 1, maxWidth: '78%', gap: 4 },
    why: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', paddingVertical: 6, paddingHorizontal: 4, minHeight: 32 },
    whyText: { ...T.caption, color: V4.ink3 },
    aiBubble: {
        flexShrink: 1, alignSelf: 'flex-start',
        backgroundColor: V4.bg, borderRadius: 20, borderCurve: 'continuous',
        paddingVertical: 10, paddingHorizontal: 14,
    },
    aiText: { ...T.body, color: V4.ink },

    userRow: { alignItems: 'flex-end' },
    userBubble: {
        maxWidth: '78%', backgroundColor: V4.ink,
        borderRadius: 20, borderCurve: 'continuous',
        paddingVertical: 10, paddingHorizontal: 14,
    },
    // 먹색 말풍선 위 글자는 바탕색 — 다크에선 둘이 같이 뒤집힌다
    userText: { ...T.body, color: V4.bg },

    typing: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 14 },
    dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: V4.ink3 },

    inputArea: { paddingTop: 8, gap: 10 },
    sugScroll: { flexGrow: 0 },
    sug: { gap: 6, paddingHorizontal: L4.pad },
    reply: {
        paddingHorizontal: 12, paddingVertical: 8, borderRadius: R4.full,
        backgroundColor: V4.bg, borderWidth: 1, borderColor: V4.line,
    },
    replyText: { ...T.small, fontFamily: 'WantedSans-SemiBold', color: V4.ink },

    inputBox: {
        marginHorizontal: L4.pad,
        flexDirection: 'row', alignItems: 'flex-end', gap: 8,
        backgroundColor: V4.bg, borderRadius: 18, borderCurve: 'continuous',
        borderWidth: 1.5, borderColor: 'transparent',
        paddingLeft: 16, paddingRight: 8, paddingVertical: 7, minHeight: 52,
    },
    inputBoxFocus: { borderColor: V4.redTint },
    input: { flex: 1, ...T.body, color: V4.ink, maxHeight: 110, paddingTop: 9, paddingBottom: 9 },
    send: {
        width: 36, height: 36, borderRadius: 18, backgroundColor: V4.red,
        alignItems: 'center', justifyContent: 'center',
    },
    sendFill: { borderRadius: 18, overflow: 'hidden' },
    sendOff: { backgroundColor: V4.surface2 },
});
