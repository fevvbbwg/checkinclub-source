import React, { useCallback, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import goalService from '@services/goalService';
import { GoalResponse } from '@/types/goal';
import Screen from '@components/v4/Screen';
import Card from '@components/v4/Card';
import Chip from '@components/v4/Chip';
import IconButton from '@components/v4/IconButton';
import Press from '@components/v4/Press';
import Progress from '@components/v4/Progress';
import { StatTiles, seoulToday } from '@components/ui/goal/parts';
import { categoryLook, goalPercent, isGoalDone as isDone } from '@/utils/goalLook';
import { T, V4 } from '@/constants/v4';

const rise = (i: number) => FadeInDown.delay(40 + Math.min(i, 8) * 60).springify().damping(18);
const TABS = ['진행 중', '완주', '지난 레이스'] as const;

function GoalRow({ goal, index, today }: { goal: GoalResponse; index: number; today: string }) {
    const look = categoryLook(goal.category);
    const pct = goalPercent(goal);
    const expired = !!goal.targetDate && goal.targetDate < today;
    const when = isDone(goal)
        ? '완주'
        : expired
            ? '마감 지남 · 정리 필요'
            : goal.dDayLabel || (goal.daysRemaining > 0 ? `D-${goal.daysRemaining}` : 'D-DAY');
    const sub = [goal.category, when].filter(Boolean).join(' · ');

    return (
        <Animated.View entering={rise(index + 3)}>
            <Card
                padding={18}
                onPress={() => router.push({ pathname: '/goal/[goalId]/GoalRaceScreen', params: { goalId: String(goal.goalId) } })}
            >
                <View style={styles.rowTop}>
                    <View style={[styles.icon, { backgroundColor: `${look.color}1F` }]}>
                        <Ionicons name={look.icon} size={20} color={look.color} />
                    </View>
                    <View style={styles.flex}>
                        <Text style={styles.rowTitle} numberOfLines={1}>{goal.title}</Text>
                        <Text style={styles.rowSub} numberOfLines={1}>{sub}</Text>
                    </View>
                    <Text style={styles.pct}>{pct}%</Text>
                </View>
                <Progress percent={pct} height={6} delay={120 + Math.min(index, 8) * 60} style={styles.bar} />
            </Card>
        </Animated.View>
    );
}

/**
 * 내 목표 — 달리는 중인 목표를 한 장씩 쌓고, 완주 · 지난 레이스는 위쪽 칩으로 바꿔 본다.
 * 오른쪽 숫자는 서버가 계산한 체크인률이다.
 */
export default function MyGoalsScreen() {
    const [loading, setLoading] = useState(true);
    const [active, setActive] = useState<GoalResponse[]>([]);
    const [archived, setArchived] = useState<GoalResponse[]>([]);
    const [tab, setTab] = useState<(typeof TABS)[number]>('진행 중');

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const [a, ar] = await Promise.all([
                goalService.getMyGoals().catch(() => [] as GoalResponse[]),
                goalService.getArchivedGoals().catch(() => [] as GoalResponse[]),
            ]);
            setActive(Array.isArray(a) ? a : []);
            setArchived(Array.isArray(ar) ? ar : []);
        } finally {
            setLoading(false);
        }
    }, []);

    useFocusEffect(useCallback(() => { load(); }, [load]));

    const today = seoulToday();
    const ongoing = active.filter((g) => !isDone(g) && (!g.targetDate || g.targetDate >= today));
    const pastMap = new Map<number, GoalResponse>();
    [...active.filter((g) => isDone(g) || (!!g.targetDate && g.targetDate < today)), ...archived].forEach((g) => pastMap.set(g.goalId, g));
    const past = Array.from(pastMap.values()).sort((a, b) => (b.targetDate ?? '').localeCompare(a.targetDate ?? ''));
    const allMap = new Map<number, GoalResponse>();
    [...active, ...archived].forEach((g) => allMap.set(g.goalId, g));
    const completed = Array.from(allMap.values()).filter(isDone);

    // 진행 중 칩엔 아직 정리하지 않은(마감이 지난) 목표도 아래에 붙인다
    const list = tab === '진행 중'
        ? [...ongoing, ...active.filter((g) => !isDone(g) && !!g.targetDate && g.targetDate < today)]
        : tab === '완주' ? completed : past;

    const create = () => router.push('/goal/create/CreateGoalScreen' as any);

    return (
        <Screen
            showBack
            title="내 목표"
            refreshing={loading}
            onRefresh={load}
            right={<IconButton icon="add" onPress={create} />}
        >
            <Animated.View entering={rise(0)}>
                <Card padding={16} onPress={create} style={styles.newCard}>
                    <View style={styles.newIcon}>
                        <Ionicons name="sparkles" size={20} color="#4D8DFF" />
                    </View>
                    <View style={styles.flex}>
                        <Text style={styles.newTitle}>새 목표 설계하기</Text>
                        <Text style={styles.newSub}>문장 하나로 코스와 행동까지 같이 짜요</Text>
                    </View>
                    <Ionicons name="chevron-forward" size={18} color={V4.ink3} />
                </Card>
            </Animated.View>

            <Animated.View entering={rise(1)} style={styles.tabs}>
                {TABS.map((t) => <Chip key={t} label={t} active={tab === t} onPress={() => setTab(t)} />)}
            </Animated.View>

            <Animated.View entering={rise(2)}>
                <StatTiles
                    items={[
                        { value: `${ongoing.length}개`, label: '진행 중', icon: 'flame', color: V4.red },
                        { value: `${past.length}개`, label: '종료', icon: 'flag', color: '#14B8A6' },
                        { value: `${completed.length}개`, label: '완주', icon: 'trophy', color: '#F59E0B' },
                    ]}
                />
            </Animated.View>

            {loading && active.length === 0 && archived.length === 0 ? (
                <View style={styles.center}><ActivityIndicator color={V4.red} /></View>
            ) : list.length === 0 ? (
                <Animated.View entering={FadeIn.duration(200)}>
                    <Card style={styles.empty}>
                        <Ionicons name="flag-outline" size={28} color={V4.ink4} />
                        <Text style={styles.emptyText}>
                            {tab === '진행 중' ? '달리는 중인 목표가 없어요' : tab === '완주' ? '아직 완주한 목표가 없어요' : '끝난 레이스가 없어요'}
                        </Text>
                    </Card>
                </Animated.View>
            ) : (
                <Animated.View key={tab} entering={FadeIn.duration(180)} style={styles.list}>
                    {list.map((g, i) => <GoalRow key={g.goalId} goal={g} index={i} today={today} />)}
                </Animated.View>
            )}

            {tab !== '지난 레이스' && past.length > 0 && (
                <Press scale={0.96} onPress={() => router.push('/goal/GoalArchiveScreen' as any)} style={styles.link} accessibilityRole="link">
                    <Text style={styles.linkText}>지난 레이스 보기</Text>
                    <Ionicons name="chevron-forward" size={14} color={V4.ink3} />
                </Press>
            )}
        </Screen>
    );
}

const styles = StyleSheet.create({
    flex: { flex: 1 },
    center: { alignItems: 'center', paddingVertical: 40 },

    newCard: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    newIcon: {
        width: 42, height: 42, borderRadius: 12, borderCurve: 'continuous',
        backgroundColor: 'rgba(77,141,255,0.14)', alignItems: 'center', justifyContent: 'center',
    },
    newTitle: { ...T.bodyB, fontSize: 15, color: V4.ink },
    newSub: { ...T.small, color: V4.ink2, marginTop: 2 },

    tabs: { flexDirection: 'row', gap: 6 },
    list: { gap: 12 },

    rowTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    icon: { width: 42, height: 42, borderRadius: 12, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center' },
    rowTitle: { ...T.bodyB, fontSize: 15, color: V4.ink },
    rowSub: { ...T.small, color: V4.ink2, marginTop: 2 },
    pct: { ...T.num, fontSize: 20, lineHeight: 26, color: V4.ink, fontVariant: ['tabular-nums'] },
    bar: { marginTop: 14 },

    empty: { alignItems: 'center', gap: 10, paddingVertical: 30 },
    emptyText: { ...T.body, color: V4.ink3 },

    link: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 2, paddingVertical: 10 },
    linkText: { ...T.small, color: V4.ink3 },
});
