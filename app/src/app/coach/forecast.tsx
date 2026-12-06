import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import Animated from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import coachService, { errorMessage } from '@services/coachService';
import goalService from '@services/goalService';
import Screen from '@components/v4/Screen';
import Card from '@components/v4/Card';
import Chip from '@components/v4/Chip';
import Button from '@components/v4/Button';
import Press from '@components/v4/Press';
import ChikiSays from '@components/coach/ChikiSays';
import { CardTitle } from '@components/coach/CoachTabs';
import { rise } from '@components/ui/profile/settings/SettingsKit';
import type { Forecast } from '@/types/coach';
import type { GoalResponse } from '@/types/goal';
import { R4, T, V4 } from '@/constants/v4';

const TAG: Record<Forecast['levers'][number]['tag'], { label: string; color: string; tint: string }> = {
    POSSIBLE: { label: '가능', color: '#16A085', tint: 'rgba(22,160,133,0.14)' },
    STRETCH: { label: '도전', color: '#E8A317', tint: 'rgba(232,163,23,0.15)' },
    OPTION: { label: '선택', color: V4.ink2, tint: V4.surface },
};

// 소수 첫째 자리까지, .0 은 뗀다
const num = (v: number | null | undefined) => (v == null ? '-' : Number.isInteger(v) ? v.toLocaleString('ko-KR') : v.toFixed(1));
const signed = (v: number | null | undefined, unit: string) => {
    if (v == null) return '-';
    if (v === 0) return '그대로';
    return `${num(Math.abs(v))}${unit} ${v > 0 ? '증가' : '감소'}`;
};

const headline = (f: Forecast) => {
    switch (f.status) {
        case 'DONE': return '이미 목표에 닿았어요';
        case 'ENDED': return '레이스가 끝났어요';
        case 'NOT_ENOUGH': return '아직 기록이 적어요';
        case 'UNSUPPORTED': return '전망을 계산할 수 없어요';
        default: return f.metric === '성공한 날' ? `${num(f.projected)}일 성공해요` : `${num(f.projected)}${f.unit}까지 가요`;
    }
};

export default function ForecastScreen() {
    const params = useLocalSearchParams<{ goalId?: string }>();
    const [goals, setGoals] = useState<GoalResponse[] | null>(null);
    const [goalId, setGoalId] = useState<number | null>(params.goalId ? Number(params.goalId) : null);
    const [data, setData] = useState<Forecast | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useFocusEffect(useCallback(() => {
        goalService.getMyGoals(false)
            .then((list) => {
                // 들어올 때 고른 목표를 맨 앞에 두어 칩이 화면 밖에 숨지 않게 한다
                const picked = params.goalId ? Number(params.goalId) : null;
                const open = list.filter((g) => g.goalType !== 'TYPE_C')
                    .sort((a, b) => Number(b.goalId === picked) - Number(a.goalId === picked));
                setGoals(open);
                setGoalId((cur) => cur ?? open[0]?.goalId ?? null);
            })
            .catch(() => setGoals([]));
    }, [params.goalId]));

    const load = useCallback((id: number) => {
        setLoading(true);
        setError(null);
        coachService.getForecast(id)
            .then(setData)
            .catch((e) => { setData(null); setError(errorMessage(e, '전망을 불러오지 못했어요.')); })
            .finally(() => setLoading(false));
    }, []);

    useEffect(() => { if (goalId != null) load(goalId); }, [goalId, load]);

    if (goals == null) {
        return <Screen showBack title="완주 전망"><ActivityIndicator color={V4.red} style={styles.spinner} /></Screen>;
    }
    if (goals.length === 0) {
        return (
            <Screen showBack title="완주 전망">
                <Card padding={20} style={styles.gap}>
                    <Text style={styles.body}>달리고 있는 목표가 없어요. 목표를 만들면 지금 속도로 어디까지 닿을지 보여 드려요.</Text>
                    <Button label="목표 만들기" icon="add" onPress={() => router.push('/goal/create/CreateGoalScreen' as any)} />
                </Card>
            </Screen>
        );
    }

    const f = data;
    return (
        <Screen showBack title="완주 전망">
            {goals.length > 1 && (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
                    {goals.map((g) => (
                        <Chip key={g.goalId} label={g.title.length > 14 ? `${g.title.slice(0, 14)}…` : g.title}
                              active={g.goalId === goalId} onPress={() => setGoalId(g.goalId)} />
                    ))}
                </ScrollView>
            )}

            {loading && !f && <ActivityIndicator color={V4.red} style={styles.spinner} />}
            {!!error && (
                <Card padding={20} style={styles.gap}>
                    <Text style={styles.body}>{error}</Text>
                    {goalId != null && <Button label="다시 시도" variant="secondary" onPress={() => load(goalId)} />}
                </Card>
            )}

            {f && (
                <>
                    <Animated.View entering={rise(0)}>
                        <Card padding={20} style={[styles.gap, loading && styles.dim]}>
                            <Text style={styles.eyebrow} numberOfLines={1}>
                                {f.goalTitle}{f.daysLeft >= 0 && f.status !== 'ENDED' ? ` · D-${f.daysLeft}` : ''}
                            </Text>
                            <Text style={styles.lead}>{f.status === 'ON_TRACK' || f.status === 'BEHIND' ? '지금 속도면 목표일에' : ' '}</Text>
                            <Text style={styles.big}>{headline(f)}</Text>
                            {f.target != null && (
                                <Text style={styles.sub}>
                                    목표 {num(f.target)}{f.unit} · 지금 {num(f.current)}{f.unit}
                                </Text>
                            )}
                            {(f.status === 'ON_TRACK' || f.status === 'BEHIND') && (
                                <View style={styles.pace}>
                                    <View style={styles.flex}>
                                        <Text style={styles.paceLabel}>지금 속도</Text>
                                        <Text style={styles.paceValue}>주 {signed(f.pacePerWeek, f.unit)}</Text>
                                    </View>
                                    <Ionicons name="arrow-forward" size={16} color={V4.ink3} />
                                    <View style={styles.flex}>
                                        <Text style={styles.paceLabel}>필요한 속도</Text>
                                        <Text style={[styles.paceValue, f.status === 'BEHIND' && styles.need]}>주 {signed(f.neededPerWeek, f.unit)}</Text>
                                    </View>
                                </View>
                            )}
                        </Card>
                    </Animated.View>

                    {f.levers.length > 0 && (
                        <Animated.View entering={rise(1)}>
                            <Card>
                                <CardTitle icon="git-branch" color="#4D8DFF" title={f.status === 'ON_TRACK' ? '이대로 가면 돼요' : '이렇게 하면 닿아요'} />
                                {f.levers.map((l, i) => (
                                    <Press
                                        key={l.title}
                                        scale={0.98}
                                        onPress={() => router.push({ pathname: '/aiChat/AIChattingScreen', params: { draft: `완주 전망에서 '${l.title}'를 골랐어. 어떻게 시작할까?` } } as any)}
                                        style={[styles.lever, i > 0 && styles.divider]}
                                        accessibilityLabel={`${l.title}, 체키와 이야기하기`}
                                    >
                                        <View style={styles.flex}>
                                            <Text style={styles.leverTitle}>{l.title}</Text>
                                            <Text style={styles.leverNote}>{l.note}</Text>
                                        </View>
                                        <View style={[styles.tag, { backgroundColor: TAG[l.tag].tint }]}>
                                            <Text style={[styles.tagText, { color: TAG[l.tag].color }]}>{TAG[l.tag].label}</Text>
                                        </View>
                                    </Press>
                                ))}
                                <Text style={styles.hint}>고르면 체키와 시작 방법을 이야기해요</Text>
                            </Card>
                        </Animated.View>
                    )}

                    <Animated.View entering={rise(2)}>
                        <ChikiSays text={f.advice} mood={f.status === 'BEHIND' ? 'idle' : 'happy'} />
                        {f.eventId != null && (
                            <Press
                                scale={0.96}
                                onPress={() => router.push(`/coach/answer/${f.eventId}` as any)}
                                style={styles.evidenceLink}
                                accessibilityRole="link"
                            >
                                <Text style={styles.linkText}>체키가 쓴 근거 보기 · 틀렸으면 고치기</Text>
                            </Press>
                        )}
                    </Animated.View>

                    <Text style={styles.foot}>지금까지 기록을 그대로 이어 본 계산이에요. 성공 확률이 아니에요.</Text>
                </>
            )}
        </Screen>
    );
}

const styles = StyleSheet.create({
    flex: { flex: 1 },
    spinner: { marginTop: 60 },
    gap: { gap: 6 },
    dim: { opacity: 0.5 },
    body: { ...T.body, color: V4.ink2 },
    chips: { gap: 8, paddingHorizontal: 2 },
    eyebrow: { ...T.small, color: V4.ink3 },
    lead: { ...T.body, color: V4.ink2, marginTop: 6 },
    big: { ...T.num, fontSize: 30, lineHeight: 38, color: V4.ink, fontVariant: ['tabular-nums'] },
    sub: { ...T.small, color: V4.ink3, fontVariant: ['tabular-nums'] },
    pace: {
        flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 12, padding: 14,
        borderRadius: R4.md, borderCurve: 'continuous', backgroundColor: V4.surface,
    },
    paceLabel: { ...T.caption, color: V4.ink3 },
    paceValue: { ...T.bodyB, color: V4.ink, fontVariant: ['tabular-nums'] },
    need: { color: V4.red },
    lever: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, minHeight: 44 },
    divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: V4.line },
    leverTitle: { ...T.bodyB, color: V4.ink },
    leverNote: { ...T.small, color: V4.ink3, marginTop: 2 },
    tag: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: R4.full },
    tagText: { ...T.caption, fontWeight: '700' },
    hint: { ...T.small, color: V4.ink3, marginTop: 4 },
    evidenceLink: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' },
    linkText: { ...T.small, color: V4.ink2, textDecorationLine: 'underline' },
    foot: { ...T.small, color: V4.ink3, textAlign: 'center', marginHorizontal: 12 },
});
