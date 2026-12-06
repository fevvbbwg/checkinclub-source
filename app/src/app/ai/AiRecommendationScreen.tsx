import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { useAIRecommendation } from '@hooks/aiSupervisor/useAiSupervisor';
import { ActionDetail, AIRecommendationResponse } from '@/types/goal';
import apiClient from '@services/api';
import actionService from '@services/ActionService';
import Screen from '@components/v4/Screen';
import Card from '@components/v4/Card';
import Button from '@components/v4/Button';
import Press from '@components/v4/Press';
import StreamText from '@components/v4/StreamText';
import { CardTitle, Evidence } from '@components/coach/CoachTabs';
import ChoiceCard from '@components/ui/goal/ChoiceCard';
import RedesignLoading from '@components/ui/goal/RedesignLoading';
import { CoachLine, koDate, seoulToday } from '@components/ui/goal/parts';
import { R4, T, V4 } from '@/constants/v4';

const REDESIGN_PRESETS = [
    '너무 어려워요',
    '시간이 부족해요',
    '의욕이 떨어졌어요',
    '다른 방법을 시도해보고 싶어요',
    '목표 방향이 바뀌었어요',
    '기타',
];

const LOADING_LINES = ['실패 패턴을 살펴보는 중', '내 리듬에 맞는 시간을 찾는 중', '더 쉬운 첫걸음을 고르는 중', '새 코스를 그리는 중'];

const AVAILABLE: Record<string, string> = { UNDER_30M: '30분 미만', UNDER_1H: '30분~1시간', OVER_1H: '1시간 이상' };
const HARD: Record<string, string> = { MORNING: '아침', LUNCH: '점심', EVENING: '저녁', WEEKEND: '주말' };
const DONE = ['COMPLETED', 'VERIFIED', 'APPROVED', 'SUCCESS'];

type Survey = { availableTime?: string | null; hardTime?: string | null };

const rise = (i: number) => FadeInDown.delay(60 + Math.min(i, 6) * 70).springify().damping(18).stiffness(170);

export default function AIRecommendationScreen() {
    const { goalId, goalTitle, mode, taskId, reason } = useLocalSearchParams<{
        goalId?: string;
        goalTitle?: string;
        mode?: string;
        taskId?: string;
        reason?: string;
    }>();

    const parsedGoalId = goalId ? Number(goalId) : null;
    const parsedTaskId = taskId ? Number(taskId) : null;
    const isRedesignMode = mode === 'redesign';

    const needsReasonInput = isRedesignMode && !reason;
    const [phase, setPhase] = useState<'input' | 'analyzing'>(
        needsReasonInput ? 'input' : 'analyzing'
    );
    const [reasonInput, setReasonInput] = useState('');
    const [selectedPreset, setSelectedPreset] = useState<string | null>(null);
    const [focus, setFocus] = useState(false);
    const [survey, setSurvey] = useState<Survey | null>(null);

    const {
        recommendations,
        loading,
        loadError,
        processingId,
        handleApprove,
        handleReject,
        moveToMain,
        loadRecommendations,
        loadPendingRecommendations,
    } = useAIRecommendation();

    useEffect(() => {
        if (!parsedGoalId) loadPendingRecommendations();
    }, [parsedGoalId, loadPendingRecommendations]);

    useEffect(() => {
        if (phase !== 'analyzing' || !parsedGoalId) return;

        loadRecommendations({
            goalId: parsedGoalId,
            mode: mode ?? 'redesign',
            taskId: parsedTaskId ?? undefined,
            reason: (reason ?? reasonInput) || undefined,
        });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [phase, parsedGoalId]);

    // 판단 근거에 설문 답을 함께 보여 준다 — 읽기만 한다
    const hasRecs = recommendations.length > 0;
    useEffect(() => {
        if (!hasRecs || survey) return;
        apiClient.get('/users/context').then((r) => setSurvey(r.data.data as Survey)).catch(() => {});
    }, [hasRecs, survey]);

    const handleSubmitReason = () => {
        const finalReason = selectedPreset === '기타' ? reasonInput : (selectedPreset ?? reasonInput);
        if (!finalReason.trim()) return;
        setReasonInput(finalReason);
        setPhase('analyzing');
    };

    if (phase === 'input') {
        const canSubmit = selectedPreset !== null && (selectedPreset !== '기타' || reasonInput.trim().length > 0);
        return (
            <Screen showBack onBack={moveToMain} aura>
                <Animated.View entering={rise(0)}>
                    <CoachLine text="이유를 알면 AI가 더 딱 맞는 코스를 다시 짜 줄 수 있어요." />
                </Animated.View>

                <Animated.View entering={rise(1)}>
                    {!!goalTitle && <Text style={styles.eyebrow} numberOfLines={1}>{goalTitle}</Text>}
                    <Text style={styles.bigTitle}>이유를 알려주세요</Text>
                </Animated.View>

                <View style={styles.choices}>
                    {REDESIGN_PRESETS.map((preset, i) => (
                        <Animated.View key={preset} entering={rise(i + 2)}>
                            <ChoiceCard
                                compact
                                label={preset}
                                selected={selectedPreset === preset}
                                onPress={() => setSelectedPreset(selectedPreset === preset ? null : preset)}
                            />
                        </Animated.View>
                    ))}
                </View>

                {selectedPreset === '기타' && (
                    <Animated.View entering={FadeIn.duration(180)}>
                        <TextInput
                            style={[styles.input, focus && styles.inputFocus]}
                            placeholder="재설계 이유를 자유롭게 적어 주세요"
                            placeholderTextColor={V4.ink4}
                            multiline
                            numberOfLines={3}
                            value={reasonInput}
                            onChangeText={setReasonInput}
                            onFocus={() => setFocus(true)}
                            onBlur={() => setFocus(false)}
                            textAlignVertical="top"
                            autoFocus
                            accessibilityLabel="재설계 이유 직접 입력"
                        />
                    </Animated.View>
                )}

                <Button
                    label="AI에게 다시 설계 받기"
                    onPress={handleSubmitReason}
                    disabled={!canSubmit}
                />
            </Screen>
        );
    }

    if (loading) {
        // 대기 중인 제안을 읽기만 할 땐 짧게 끝나니 가벼운 스피너로 둔다
        if (!parsedGoalId) {
            return (
                <View style={styles.full}>
                    <ActivityIndicator color={V4.red} />
                </View>
            );
        }
        return (
            <View style={styles.fill}>
                <RedesignLoading
                    absolute={false}
                    title={isRedesignMode ? 'AI 코스 재설계' : 'AI 감독관 분석'}
                    lines={LOADING_LINES}
                />
            </View>
        );
    }

    if (loadError) {
        return (
            <Screen showBack onBack={moveToMain} aura title="제안을 불러오지 못했어요">
                <Card style={styles.errorCard}>
                    <Ionicons name="alert-circle-outline" size={36} color={V4.red} />
                    <Text style={styles.errorText}>{loadError}</Text>
                </Card>
                <Button label="메인으로 돌아가기" onPress={moveToMain} />
            </Screen>
        );
    }

    const first = recommendations[0];

    return (
        <Screen
            showBack
            onBack={moveToMain}
            aura
            eyebrow={first ? `AI 코스 재설계 · ${koDate(first.createdAt)}` : undefined}
            title={hasRecs ? '코스를 이렇게\n바꿔 볼까요?' : '재설계 제안'}
            subtitle={goalTitle || undefined}
        >
            {!hasRecs ? (
                <Animated.View entering={rise(0)} style={styles.emptyWrap}>
                    <CoachLine
                        mood="sleepy"
                        text={isRedesignMode ? '지금은 다시 짤 제안이 없어요.' : '지금 기다리는 제안이 없어요. 이대로 계속 달려요.'}
                    />
                    <Button label="메인으로 돌아가기" variant="secondary" onPress={moveToMain} />
                </Animated.View>
            ) : (
                recommendations.map((rec, i) => (
                    <RecommendationDetail
                        key={rec.recommendationId}
                        rec={rec}
                        index={i}
                        multi={recommendations.length > 1}
                        survey={survey}
                        reason={reason ?? (reasonInput || undefined)}
                        isProcessing={processingId === rec.recommendationId}
                        onApprove={() =>
                            handleApprove(
                                rec.recommendationId,
                                rec.originalGoalId,
                                rec.recommendedTitle,
                                mode
                            )
                        }
                        onReject={() => handleReject(rec.recommendationId)}
                    />
                ))
            )}
        </Screen>
    );
}

function Block({ title, body, children, last, stream }: {
    title: string; body: string; children?: React.ReactNode; last?: boolean; stream?: boolean;
}) {
    return (
        <View style={[styles.block, !last && styles.blockDivider]}>
            <Text style={styles.blockTitle}>{title}</Text>
            {stream
                ? <StreamText text={body} style={styles.blockBody} maxDuration={1200} />
                : <Text style={styles.blockBody}>{body}</Text>}
            {children}
        </View>
    );
}

/**
 * 재설계 제안 하나. 무엇이 바뀌는지 → 왜 그렇게 봤는지 → 그 판단의 숫자 순서로 읽힌다.
 * 원래 행동의 이름과 기록은 행동 상세에서 읽어 온다.
 */
function RecommendationDetail({
    rec,
    index,
    multi,
    survey,
    reason,
    isProcessing,
    onApprove,
    onReject,
}: {
    rec: AIRecommendationResponse;
    index: number;
    multi: boolean;
    survey: Survey | null;
    reason?: string;
    isProcessing: boolean;
    onApprove: () => void;
    onReject: () => void;
}) {
    const [original, setOriginal] = useState<ActionDetail | null>(null);

    useEffect(() => {
        if (!rec.originalActionId) return;
        let alive = true;
        actionService.getActionDetail(rec.originalActionId)
            .then((d) => { if (alive) setOriginal(d); })
            .catch(() => {});
        return () => { alive = false; };
    }, [rec.originalActionId]);

    const today = seoulToday();
    const last3 = [0, 1, 2].map((k) => new Date(new Date(`${today}T00:00:00+09:00`).getTime() - (k + 1) * 86400000 + 9 * 3600000).toISOString().slice(0, 10));
    const done3 = original
        ? last3.filter((d) => original.checkInHistory.some((c) => c.checkinDate?.slice(0, 10) === d && ((c.distanceEarned ?? 0) > 0 || DONE.includes(c.status)))).length
        : null;
    const rate = original && original.totalCheckins > 0 ? Math.round((original.successfulCheckins / original.totalCheckins) * 100) : null;

    const facts: { k: string; v: string }[] = [];
    if (done3 != null) facts.push({ k: '최근 3일 완주', v: `${done3} / 3` });
    if (original) facts.push({ k: '연속 완주', v: `${original.currentStreak}일` });
    if (rate != null) facts.push({ k: '완주율', v: `${rate}%` });
    if (survey?.hardTime) facts.push({ k: '힘든 시간(설문)', v: HARD[survey.hardTime] ?? survey.hardTime });
    if (survey?.availableTime) facts.push({ k: '하루 여유(설문)', v: AVAILABLE[survey.availableTime] ?? survey.availableTime });

    const base = index * 4;
    return (
        <>
            {multi && <Text style={styles.recHead}>제안 {index + 1}</Text>}

            <Animated.View entering={rise(base)}>
                <Card padding={20}>
                    <Text style={styles.cardHead}>무엇이 달라지나요</Text>
                    <View style={styles.compare}>
                        <View style={styles.box}>
                            <Text style={styles.boxLabel}>지금</Text>
                            <Text style={styles.boxValue} numberOfLines={3}>{original?.title ?? '기존 행동'}</Text>
                        </View>
                        <Ionicons name="arrow-forward" size={16} color={V4.ink3} />
                        <View style={[styles.box, styles.boxNew]}>
                            <Text style={[styles.boxLabel, styles.boxLabelNew]}>제안</Text>
                            <Text style={styles.boxValue} numberOfLines={3}>{rec.recommendedTitle}</Text>
                        </View>
                    </View>
                    <View style={styles.dl}>
                        {!!rec.recommendedDescription && <Row k="방법" v={rec.recommendedDescription} />}
                        <Row k="반복" v={rec.recommendedRecurrenceRule === 'DAILY' ? '매일' : '매주'} />
                    </View>
                </Card>
            </Animated.View>

            <Animated.View entering={rise(base + 1)}>
                <Card padding={20}>
                    <CardTitle icon="sparkles" color="#B05CE0" title="왜 제안했나요" />
                    {!!rec.triggerReason && (
                        <Block title="발동 사유" body={rec.triggerReason}>
                            {original && <Evidence text={`연속 ${original.currentStreak}일 · 완주 ${original.successfulCheckins}회`} source="체크인" />}
                        </Block>
                    )}
                    {!!rec.analysisContent && (
                        <Block title="실패 원인 분석" body={rec.analysisContent} stream>
                            <Evidence text={reason ? `내가 고른 이유 · ${reason}` : '체크인 기록과 설문'} source="AI 분석" />
                        </Block>
                    )}
                    {!!rec.aiReasoning && (
                        <Block title="재설계 이유" body={rec.aiReasoning} last />
                    )}
                    {rec.eventId != null && (
                        <Press
                            scale={0.96}
                            onPress={() => router.push(`/coach/answer/${rec.eventId}` as any)}
                            style={styles.evidenceLink}
                            accessibilityRole="link"
                        >
                            <Text style={styles.linkText}>체키가 쓴 근거 보기 · 틀렸으면 고치기</Text>
                        </Press>
                    )}
                </Card>
            </Animated.View>

            {facts.length > 0 && (
                <Animated.View entering={rise(base + 2)}>
                    <Card padding={20}>
                        <CardTitle icon="document-text" title="이렇게 판단한 근거" />
                        <View style={styles.dl}>
                            {facts.map((f) => <Row key={f.k} k={f.k} v={f.v} strong />)}
                        </View>
                    </Card>
                </Animated.View>
            )}

            <Animated.View entering={rise(base + 3)} style={styles.actions}>
                <Text style={styles.notice}>바꾸면 기존 행동은 새 행동으로 교체돼요.</Text>
                {isProcessing ? (
                    <View style={styles.processing}>
                        <ActivityIndicator color={V4.red} size="small" />
                        <Text style={styles.processingText}>처리하는 중...</Text>
                    </View>
                ) : (
                    <View style={styles.buttonRow}>
                        <Button label="그대로" variant="secondary" onPress={onReject} style={styles.btnKeep} />
                        <Button label="이렇게 바꾸기" onPress={onApprove} style={styles.btnApprove} />
                    </View>
                )}
                <Press scale={0.96} onPress={() => router.push('/aiChat/AIChattingScreen' as any)} style={styles.link} accessibilityRole="link">
                    <Text style={styles.linkText}>감독관과 상의하기</Text>
                </Press>
            </Animated.View>
        </>
    );
}

function Row({ k, v, strong }: { k: string; v: string; strong?: boolean }) {
    return (
        <View style={styles.row}>
            <Text style={styles.dt}>{k}</Text>
            <Text style={[styles.dd, strong && styles.ddStrong]}>{v}</Text>
        </View>
    );
}

const styles = StyleSheet.create({
    full: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: V4.page },
    fill: { flex: 1 },

    eyebrow: { ...T.small, color: V4.ink3, marginTop: 6 },
    bigTitle: { ...T.hero, fontSize: 27, lineHeight: 36, color: V4.ink, marginTop: 4 },
    choices: { gap: 10 },
    input: {
        ...T.body, color: V4.ink, minHeight: 96,
        backgroundColor: V4.bg, borderRadius: R4.md, padding: 16,
        borderWidth: 1.5, borderColor: 'transparent',
    },
    inputFocus: { borderColor: V4.red },

    errorCard: { alignItems: 'center', gap: 12, paddingVertical: 28 },
    errorText: { ...T.body, color: V4.ink2, textAlign: 'center' },

    emptyWrap: { gap: 16 },

    recHead: { ...T.caption, fontSize: 12, color: V4.ink3, marginTop: 6 },
    cardHead: { ...T.h, color: V4.ink, marginBottom: 14 },
    compare: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    box: { flex: 1, backgroundColor: V4.surface, borderRadius: R4.md, borderCurve: 'continuous', padding: 14, gap: 4 },
    boxNew: { backgroundColor: V4.redSoft },
    boxLabel: { ...T.caption, color: V4.ink3 },
    boxLabelNew: { color: V4.red },
    boxValue: { ...T.bodyB, color: V4.ink },

    dl: { gap: 10, marginTop: 14 },
    row: { flexDirection: 'row', gap: 14, alignItems: 'flex-start' },
    dt: { width: 96, ...T.small, fontSize: 13, color: V4.ink2 },
    dd: { flex: 1, ...T.small, fontSize: 13, lineHeight: 19, color: V4.ink },
    ddStrong: { fontFamily: 'WantedSans-SemiBold', textAlign: 'right' },

    block: { paddingVertical: 12 },
    blockDivider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: V4.line },
    blockTitle: { ...T.bodyB, color: V4.ink, marginBottom: 4 },
    blockBody: { ...T.body, color: V4.ink2 },

    actions: { gap: 10 },
    notice: { ...T.caption, color: V4.ink3, textAlign: 'center' },
    processing: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, padding: 16 },
    processingText: { ...T.small, color: V4.ink2 },
    buttonRow: { flexDirection: 'row', gap: 10 },
    btnKeep: { flex: 1 },
    btnApprove: { flex: 2 },
    link: { alignItems: 'center', paddingVertical: 10 },
    evidenceLink: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center', marginTop: 4 },
    linkText: { ...T.small, color: V4.ink2, textDecorationLine: 'underline' },
});
