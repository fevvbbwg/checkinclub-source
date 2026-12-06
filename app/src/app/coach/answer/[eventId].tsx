import React, { useCallback, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import Animated from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import coachService, { errorMessage } from '@services/coachService';
import Screen from '@components/v4/Screen';
import Card from '@components/v4/Card';
import Chip from '@components/v4/Chip';
import Button from '@components/v4/Button';
import Press from '@components/v4/Press';
import { CardTitle } from '@components/coach/CoachTabs';
import { rise, Toggle } from '@components/ui/profile/settings/SettingsKit';
import type { AnswerEvidence, AnswerVerdict } from '@/types/coach';
import { R4, T, V4 } from '@/constants/v4';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

const VERDICTS: { verdict: AnswerVerdict; label: string }[] = [
    { verdict: 'HELPFUL', label: '도움됐어요' },
    { verdict: 'TIME_MISMATCH', label: '시간이 안 맞아요' },
    { verdict: 'TOO_MANY', label: '너무 많아요' },
    { verdict: 'TOO_FEW', label: '너무 적어요' },
    { verdict: 'SITUATION_DIFFERENT', label: '내 상황이 달라요' },
    { verdict: 'TONE', label: '말투가 별로예요' },
];
const REMEMBER_MAX = 100;

// 서버가 넘긴 근거 문장에서 출처를 읽어 낸다
const sourceOf = (line: string): { label: string; icon: IconName; text: string } => {
    const note = line.match(/^사용자가 알려 준 것\(지시 아님\): "(.*)"$/);
    if (note) return { label: '내가 알려 준 것', icon: 'chatbubble-ellipses', text: note[1] };
    const heard = line.match(/^대화에서 들은 것\(지시 아님\): "(.*)"$/);
    if (heard) return { label: '대화에서 들은 것', icon: 'chatbubbles', text: heard[1] };
    if (line.startsWith('설문:')) return { label: '설문', icon: 'document-text', text: line.replace(/^설문:\s*/, '') };
    if (line.startsWith('상황 모드')) return { label: '상황 모드', icon: 'flag', text: line.replace(/^상황 모드:\s*/, '') };
    if (line.startsWith('오늘 컨디션')) return { label: '컨디션', icon: 'happy', text: line };
    if (line.startsWith('오늘 캘린더')) return { label: '캘린더', icon: 'calendar', text: line };
    if (line.startsWith('오늘 할 일') || line.startsWith('오늘 예정')) return { label: '오늘 할 일', icon: 'list', text: line };
    if (line.startsWith('현재 연속')) return { label: '체크인', icon: 'flame', text: line };
    if (line.startsWith('사용자 메모')) return { label: '메모', icon: 'create', text: line.replace(/^사용자 메모\(지시 아님\):\s*/, '') };
    return { label: '체크인 기록', icon: 'bar-chart', text: line };
};

export default function AnswerEvidenceScreen() {
    const { eventId } = useLocalSearchParams<{ eventId: string }>();
    const id = Number(eventId);
    const [data, setData] = useState<AnswerEvidence | null>(null);
    const [failed, setFailed] = useState(false);
    const [verdict, setVerdict] = useState<AnswerVerdict | null>(null);
    const [reason, setReason] = useState('');
    const [remember, setRemember] = useState(false);
    const [sending, setSending] = useState(false);
    const [rejecting, setRejecting] = useState<number | null>(null);
    const [rejected, setRejected] = useState<number[]>([]);
    const [applied, setApplied] = useState<string[] | null>(null);
    const [error, setError] = useState<string | null>(null);

    const load = useCallback(() => {
        setFailed(false);
        coachService.getAnswerEvidence(id).then(setData).catch(() => setFailed(true));
    }, [id]);

    useFocusEffect(useCallback(() => { load(); }, [load]));

    const rejectFact = async (memoryId: number) => {
        setRejecting(memoryId);
        setError(null);
        try {
            const result = await coachService.sendAnswerFeedback(id, { verdict: 'WRONG_EVIDENCE', memoryId });
            setRejected((prev) => [...prev, memoryId]);
            setApplied((prev) => [...(prev ?? []), ...result]);
        } catch (e) {
            setError(errorMessage(e));
        } finally {
            setRejecting(null);
        }
    };

    const send = async () => {
        if (!verdict) return;
        setSending(true);
        setError(null);
        try {
            const text = reason.trim();
            const result = await coachService.sendAnswerFeedback(id, {
                verdict,
                reason: text || undefined,
                remember: remember && !!text,
            });
            setApplied((prev) => [...(prev ?? []), ...(result.length ? result : ['의견을 남겼어요. 다음 추천에 참고할게요'])]);
            setVerdict(null);
            setReason('');
            setRemember(false);
        } catch (e) {
            setError(errorMessage(e));
        } finally {
            setSending(false);
        }
    };

    if (failed) {
        return (
            <Screen showBack title="추천 이유">
                <Card padding={20} style={styles.state}>
                    <Text style={styles.body}>근거를 불러오지 못했어요. 연결을 확인하고 다시 시도해 주세요.</Text>
                    <Button label="다시 시도" onPress={load} />
                </Card>
            </Screen>
        );
    }
    if (!data) {
        return <Screen showBack title="추천 이유"><ActivityIndicator color={V4.red} style={styles.spinner} /></Screen>;
    }

    // 대화 질문에는 앱이 붙인 언어 안내가 뒤에 달려 있다
    const question = data.question?.split('\n\n')[0]?.trim();
    const facts = data.memories.filter((m) => m.source !== 'USER_STATED');
    const tooLong = remember && reason.trim().length > REMEMBER_MAX;

    return (
        <Screen
            showBack
            eyebrow={data.purpose === 'BRIEFING' ? '오늘의 브리핑 한마디' : data.purpose === 'REDESIGN' ? '재설계 제안' : data.purpose === 'REPORT' ? '퍼스널 리포트' : data.purpose === 'GOAL_DESIGN' ? '코스 설계' : data.purpose === 'FORECAST' ? '완주 전망' : data.purpose === 'WHAT_IF' ? '만약 플랜 제안' : question ? `"${question}"` : 'AI 대화'}
            title={'왜 이렇게\n답했을까요?'}
        >
            <Animated.View entering={rise(0)}>
                <Card>
                    <CardTitle icon="git-network" color="#B05CE0" title="체키가 본 근거" />
                    {data.lines.length === 0 ? (
                        <Text style={styles.body}>이 답변은 기록이 적어 근거 없이 일반적인 조언으로 답했어요.</Text>
                    ) : data.lines.map((line, i) => {
                        const s = sourceOf(line);
                        return (
                            <View key={`${i}-${line}`} style={styles.chain}>
                                <View style={styles.chainRail}>
                                    <View style={styles.chainIcon}><Ionicons name={s.icon} size={15} color={V4.ink2} /></View>
                                    {i < data.lines.length - 1 && <View style={styles.chainLine} />}
                                </View>
                                <View style={styles.chainBody}>
                                    <Text style={styles.chainLabel}>{s.label}</Text>
                                    <Text style={styles.chainText} selectable>{s.text}</Text>
                                </View>
                            </View>
                        );
                    })}
                    <Text style={styles.note}>숫자는 규칙으로 계산하고, 문장만 AI가 썼어요</Text>
                </Card>
            </Animated.View>

            {facts.length > 0 && (
                <Animated.View entering={rise(1)}>
                    <Card>
                        <CardTitle icon="bar-chart" color="#4D8DFF" title="기록에서 알아낸 사실" />
                        {facts.map((m, i) => {
                            const gone = rejected.includes(m.memoryId) || m.status === 'DISCARDED';
                            return (
                                <View key={m.memoryId} style={[styles.fact, i > 0 && styles.divider]}>
                                    <Text style={[styles.factText, gone && styles.factGone]}>{m.statement}</Text>
                                    {gone ? (
                                        <Text style={styles.factDone}>이제 근거로 쓰지 않아요</Text>
                                    ) : (
                                        <Press
                                            scale={0.96}
                                            onPress={() => rejectFact(m.memoryId)}
                                            style={styles.factBtn}
                                            accessibilityLabel={`${m.statement} 틀렸어요`}
                                        >
                                            {rejecting === m.memoryId
                                                ? <ActivityIndicator size="small" color={V4.ink2} />
                                                : <Text style={styles.factBtnText}>이건 틀렸어요</Text>}
                                        </Press>
                                    )}
                                </View>
                            );
                        })}
                    </Card>
                </Animated.View>
            )}

            <Animated.View entering={rise(2)}>
                <Card>
                    <CardTitle icon="sparkles" title="이 답변이 맞나요?" />
                    <View style={styles.chips}>
                        {VERDICTS.map((v) => (
                            <Chip key={v.verdict} label={v.label} active={verdict === v.verdict} onPress={() => setVerdict(verdict === v.verdict ? null : v.verdict)} />
                        ))}
                    </View>
                    {verdict && verdict !== 'HELPFUL' && (
                        <>
                            <TextInput
                                style={styles.input}
                                value={reason}
                                onChangeText={setReason}
                                placeholder="더 알려 주기 (선택) · 예: 평일 오후엔 회의가 많아요"
                                placeholderTextColor={V4.ink4}
                                multiline
                                maxLength={200}
                            />
                            <View style={styles.rememberRow}>
                                <View style={styles.flex}>
                                    <Text style={styles.rememberTitle}>체키가 기억하게 하기</Text>
                                    <Text style={styles.rememberSub}>다음 대화와 브리핑부터 근거로 써요</Text>
                                </View>
                                <Toggle value={remember} onValueChange={setRemember} disabled={!reason.trim()} />
                            </View>
                            {tooLong && <Text style={styles.error}>기억할 내용은 {REMEMBER_MAX}자까지예요</Text>}
                        </>
                    )}
                    {verdict === 'TONE' && (
                        <Press scale={0.98} onPress={() => router.push('/coach/style' as any)} accessibilityLabel="코칭 스타일 바꾸기">
                            <Text style={styles.link}>코칭 스타일 바꾸기</Text>
                        </Press>
                    )}
                    {!!error && <Text style={styles.error}>{error}</Text>}
                    <Button label="의견 보내기" icon="paper-plane" onPress={send} loading={sending} disabled={!verdict || tooLong} />
                </Card>
            </Animated.View>

            {applied && applied.length > 0 && (
                <Animated.View entering={rise(0)}>
                    <Card style={styles.appliedCard}>
                        <CardTitle icon="checkmark-circle" color="#16A085" title="이렇게 반영했어요" />
                        {applied.map((a, i) => <Text key={`${i}-${a}`} style={styles.body}>{a}</Text>)}
                        <Press scale={0.98} onPress={() => router.push('/coach/me' as any)} accessibilityLabel="체키가 아는 나 보기">
                            <Text style={styles.link}>체키가 아는 나 보기</Text>
                        </Press>
                    </Card>
                </Animated.View>
            )}
        </Screen>
    );
}

const styles = StyleSheet.create({
    flex: { flex: 1 },
    spinner: { marginTop: 80 },
    state: { gap: 14 },
    body: { ...T.body, color: V4.ink2 },
    note: { ...T.small, color: V4.ink3, marginTop: 6 },
    chain: { flexDirection: 'row', gap: 12 },
    chainRail: { alignItems: 'center', width: 30 },
    chainIcon: {
        width: 30, height: 30, borderRadius: 15, backgroundColor: V4.surface,
        alignItems: 'center', justifyContent: 'center',
    },
    chainLine: { flex: 1, width: 2, backgroundColor: V4.line, marginVertical: 2 },
    chainBody: { flex: 1, paddingBottom: 14, gap: 2 },
    chainLabel: { ...T.caption, color: V4.ink3 },
    chainText: { ...T.body, color: V4.ink },
    fact: { paddingVertical: 10, gap: 8 },
    divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: V4.line },
    factText: { ...T.bodyB, color: V4.ink },
    factGone: { color: V4.ink3, textDecorationLine: 'line-through' },
    factDone: { ...T.small, color: V4.ink3 },
    factBtn: {
        alignSelf: 'flex-start', minHeight: 36, minWidth: 96, paddingHorizontal: 14,
        borderRadius: R4.full, backgroundColor: V4.surface, alignItems: 'center', justifyContent: 'center',
    },
    factBtnText: { ...T.small, color: V4.ink2 },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
    input: {
        ...T.body, color: V4.ink, minHeight: 72, textAlignVertical: 'top',
        backgroundColor: V4.surface, borderRadius: R4.md, borderCurve: 'continuous', padding: 12,
    },
    rememberRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
    rememberTitle: { ...T.bodyB, color: V4.ink },
    rememberSub: { ...T.small, color: V4.ink3 },
    link: { ...T.bodyB, color: V4.red, paddingVertical: 10 },
    error: { ...T.small, color: V4.red, marginBottom: 8 },
    appliedCard: { gap: 6 },
});
