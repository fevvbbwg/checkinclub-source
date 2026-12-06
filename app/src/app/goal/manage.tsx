import React, { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import goalService from '@services/goalService';
import aiService from '@services/AiSupervisorService';
import type { GoalResponse } from '@/types/goal';
import Screen from '@components/v4/Screen';
import Card from '@components/v4/Card';
import IconButton from '@components/v4/IconButton';
import Press from '@components/v4/Press';
import Progress from '@components/v4/Progress';
import EmptyState from '@components/v4/state/EmptyState';
import ErrorState from '@components/v4/state/ErrorState';
import { SkeletonBlock, SkeletonGroup } from '@components/v4/state/Skeleton';
import { StatTiles, seoulToday } from '@components/ui/goal/parts';
import { categoryLook, goalPercent, isGoalDone } from '@/utils/goalLook';
import { R4, T, V4 } from '@/constants/v4';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

const rise = (i: number) => FadeInDown.delay(40 + Math.min(i, 8) * 60).springify().damping(18);
const CREATE = '/goal/create/CreateGoalScreen';

const ACTIONS: { icon: IconName; label: string; go: (g: GoalResponse) => void }[] = [
    { icon: 'speedometer-outline', label: '트랙', go: (g) => router.push({ pathname: '/goal/[goalId]/GoalRaceScreen', params: { goalId: String(g.goalId) } }) },
    { icon: 'list-outline', label: '할 일', go: (g) => router.push({ pathname: '/goal/[goalId]/GoalFeedScreen', params: { goalId: String(g.goalId) } }) },
    { icon: 'car-sport-outline', label: '3D', go: (g) => router.push(`/goal/${g.goalId}/drive` as any) },
    {
        icon: 'construct-outline',
        label: '재설계',
        go: (g) => router.push({ pathname: '/ai/AiRecommendationScreen', params: { goalId: String(g.goalId), goalTitle: g.title, mode: 'redesign' } } as any),
    },
];

function GoalCard({ goal, index }: { goal: GoalResponse; index: number }) {
    const look = categoryLook(goal.category);
    const pct = goalPercent(goal);
    const when = goal.dDayLabel || (goal.daysRemaining > 0 ? `D-${goal.daysRemaining}` : 'D-DAY');
    return (
        <Animated.View entering={rise(index + 4)}>
            <Card padding={16} onPress={() => ACTIONS[0].go(goal)}>
                <View style={styles.goalTop}>
                    <View style={[styles.goalIcon, { backgroundColor: `${look.color}1F` }]}>
                        <Ionicons name={look.icon} size={20} color={look.color} />
                    </View>
                    <View style={styles.flex}>
                        <Text style={styles.goalTitle} numberOfLines={1}>{goal.title}</Text>
                        <Text style={styles.goalSub} numberOfLines={1}>{[goal.crewName || goal.category, when].filter(Boolean).join(' · ')}</Text>
                    </View>
                    <Text style={styles.pct}>{pct}%</Text>
                </View>
                <Progress percent={pct} height={6} delay={120 + Math.min(index, 8) * 60} style={styles.bar} />
                <View style={styles.actions}>
                    {ACTIONS.map((a) => (
                        <Press key={a.label} scale={0.94} haptic="select" onPress={() => a.go(goal)} style={styles.action} accessibilityLabel={`${goal.title} ${a.label}`}>
                            <Ionicons name={a.icon} size={15} color={V4.ink2} />
                            <Text style={styles.actionText}>{a.label}</Text>
                        </Press>
                    ))}
                </View>
            </Card>
        </Animated.View>
    );
}

/**
 * 목표 관리 — 새 목표 만들기를 맨 위에 두고, 달리는 목표마다 트랙 · 할 일 · 3D · 재설계로 바로 간다.
 * 마감이 지났는데 정리하지 않은 목표는 따로 알려 준다.
 */
export default function GoalManageScreen() {
    const [loading, setLoading] = useState(true);
    const [failed, setFailed] = useState(false);
    const [active, setActive] = useState<GoalResponse[]>([]);
    const [archived, setArchived] = useState<GoalResponse[]>([]);
    const [pending, setPending] = useState(0);

    const load = useCallback(async () => {
        setLoading(true);
        setFailed(false);
        try {
            const [a, ar, rec] = await Promise.all([
                goalService.getMyGoals(),
                goalService.getArchivedGoals().catch(() => [] as GoalResponse[]),
                aiService.getPendingRecommendations().catch(() => []),
            ]);
            setActive(Array.isArray(a) ? a : []);
            setArchived(Array.isArray(ar) ? ar : []);
            setPending(new Set((rec ?? []).map((r) => r.interventionId)).size);
        } catch {
            setFailed(true);
        } finally {
            setLoading(false);
        }
    }, []);

    useFocusEffect(useCallback(() => { load(); }, [load]));

    const today = seoulToday();
    const ongoing = active.filter((g) => !isGoalDone(g) && (!g.targetDate || g.targetDate >= today));
    const overdue = active.filter((g) => !isGoalDone(g) && !!g.targetDate && g.targetDate < today);
    const all = new Map<number, GoalResponse>();
    [...active, ...archived].forEach((g) => all.set(g.goalId, g));
    const completed = Array.from(all.values()).filter(isGoalDone).length;
    const avg = ongoing.length ? Math.round(ongoing.reduce((s, g) => s + goalPercent(g), 0) / ongoing.length) : 0;

    const create = () => router.push(CREATE as any);
    const first = overdue[0];
    // 불러오지 못했을 땐 0으로 채운 숫자를 보여 주지 않는다
    const ready = !failed && !(loading && active.length === 0);

    return (
        <Screen
            showBack
            title="목표 관리"
            refreshing={loading && active.length > 0}
            onRefresh={load}
            right={<IconButton icon="add" onPress={create} />}
        >
            <Animated.View entering={rise(0)}>
                <Press scale={0.97} haptic="light" onPress={create} style={styles.hero} accessibilityRole="button" accessibilityLabel="새 목표 만들기">
                    <View style={styles.heroIcon}><Ionicons name="add" size={26} color="#FFFFFF" /></View>
                    <View style={styles.flex}>
                        <Text style={styles.heroTitle}>새 목표 만들기</Text>
                        <Text style={styles.heroSub}>문장 하나면 코스와 할 일까지 같이 짜요</Text>
                    </View>
                    <Ionicons name="chevron-forward" size={18} color="#FFFFFFCC" />
                </Press>
            </Animated.View>

            <Animated.View entering={rise(1)} style={styles.two}>
                <Card padding={14} style={styles.half} onPress={() => router.push('/ai/AiRecommendationScreen' as any)}>
                    <View style={[styles.tile, { backgroundColor: 'rgba(139,108,255,0.14)' }]}>
                        <Ionicons name="construct" size={18} color="#8B6CFF" />
                    </View>
                    <Text style={styles.halfTitle}>코스 재설계</Text>
                    <Text style={styles.halfSub}>{ready && pending > 0 ? `제안 ${pending}건` : '지금 페이스에 맞게'}</Text>
                </Card>
                <Card padding={14} style={styles.half} onPress={() => router.push('/goal/GoalArchiveScreen' as any)}>
                    <View style={[styles.tile, { backgroundColor: 'rgba(232,163,23,0.15)' }]}>
                        <Ionicons name="trophy" size={18} color="#E8A317" />
                    </View>
                    <Text style={styles.halfTitle}>지난 목표</Text>
                    <Text style={styles.halfSub}>{ready ? `완주 ${completed}개` : '끝난 레이스'}</Text>
                </Card>
            </Animated.View>

            {ready && (
                <Animated.View entering={rise(2)}>
                    <StatTiles
                        items={[
                            { value: `${ongoing.length}개`, label: '진행 중', icon: 'flame', color: V4.red },
                            { value: `${completed}개`, label: '완주', icon: 'trophy', color: '#F59E0B' },
                            { value: `${avg}%`, label: '평균 체크인률', icon: 'pulse', color: '#14B8A6' },
                        ]}
                    />
                </Animated.View>
            )}

            {ready && !!first && (
                <Animated.View entering={rise(3)}>
                    <Press
                        scale={0.98}
                        onPress={() => router.push({ pathname: '/goal/[goalId]/GoalRaceScreen', params: { goalId: String(first.goalId) } })}
                        style={styles.alert}
                    >
                        <View style={styles.alertIcon}><Ionicons name="warning" size={18} color="#E8920C" /></View>
                        <View style={styles.flex}>
                            <Text style={styles.goalTitle} numberOfLines={1}>마감이 지난 목표가 {overdue.length}개 있어요</Text>
                            <Text style={styles.goalSub} numberOfLines={1}>{first.title} · 결과를 확인하고 정리해요</Text>
                        </View>
                        <Ionicons name="chevron-forward" size={16} color={V4.ink3} />
                    </Press>
                </Animated.View>
            )}

            <View style={styles.head}>
                <Text style={styles.headTitle}>진행 중</Text>
                <Press scale={0.96} hitSlop={10} onPress={() => router.push('/goal/MyGoalsScreen' as any)} style={styles.headLink}>
                    <Text style={styles.headLinkText}>전체 목록</Text>
                    <Ionicons name="chevron-forward" size={14} color={V4.red} />
                </Press>
            </View>

            {loading && active.length === 0 ? (
                <SkeletonGroup style={styles.list}>
                    {[0, 1].map((i) => <SkeletonBlock key={i} height={150} radius={R4.card} />)}
                </SkeletonGroup>
            ) : failed ? (
                <ErrorState title="목표를 불러오지 못했어요" onRetry={load} />
            ) : ongoing.length === 0 ? (
                <EmptyState
                    title="달리는 목표가 없어요"
                    body="목표를 한 문장 알려 주면 코스를 그려 드릴게요."
                    action={{ label: '새 목표 만들기', onPress: create }}
                />
            ) : (
                <View style={styles.list}>
                    {ongoing.map((g, i) => <GoalCard key={g.goalId} goal={g} index={i} />)}
                </View>
            )}

            <Card padding={0}>
                {[
                    { icon: 'flag' as IconName, label: '내 레이스 기록', sub: '순위와 지난 기록', href: '/profile/race-records' },
                    { icon: 'document-text' as IconName, label: '리포트 보관함', sub: '주간 · 완주 리포트', href: '/report/shelf' },
                ].map((r, i) => (
                    <Press key={r.label} scale={1} onPress={() => router.push(r.href as any)} style={[styles.linkRow, i > 0 && styles.divider]}>
                        <View style={styles.linkIcon}><Ionicons name={r.icon} size={17} color={V4.ink2} /></View>
                        <View style={styles.flex}>
                            <Text style={styles.goalTitle}>{r.label}</Text>
                            <Text style={styles.goalSub}>{r.sub}</Text>
                        </View>
                        <Ionicons name="chevron-forward" size={16} color={V4.ink3} />
                    </Press>
                ))}
            </Card>
        </Screen>
    );
}

const styles = StyleSheet.create({
    flex: { flex: 1 },

    hero: {
        flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16,
        borderRadius: R4.card, borderCurve: 'continuous', backgroundColor: V4.red,
        boxShadow: '0 12px 26px rgba(245,38,74,0.28)',
        experimental_backgroundImage: 'linear-gradient(115deg, #F5264A 0%, #FF7A50 100%)',
    } as any,
    heroIcon: {
        width: 46, height: 46, borderRadius: 15, borderCurve: 'continuous',
        backgroundColor: '#FFFFFF38', alignItems: 'center', justifyContent: 'center',
    },
    heroTitle: { ...T.h, fontSize: 17, color: '#FFFFFF' },
    heroSub: { ...T.small, color: '#FFFFFFE6', marginTop: 2 },

    two: { flexDirection: 'row', gap: 10 },
    half: { flex: 1, gap: 4 },
    tile: { width: 36, height: 36, borderRadius: 12, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
    halfTitle: { ...T.bodyB, color: V4.ink },
    halfSub: { ...T.small, color: V4.ink3 },

    alert: {
        flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14,
        borderRadius: R4.card, borderCurve: 'continuous', backgroundColor: 'rgba(255,176,32,0.14)',
    },
    alertIcon: { width: 36, height: 36, borderRadius: 12, backgroundColor: 'rgba(255,176,32,0.2)', alignItems: 'center', justifyContent: 'center' },

    head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 },
    headTitle: { ...T.h, color: V4.ink },
    headLink: { flexDirection: 'row', alignItems: 'center', gap: 2 },
    headLinkText: { ...T.small, fontWeight: '700', color: V4.red },

    list: { gap: 12 },
    goalTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    goalIcon: { width: 42, height: 42, borderRadius: 12, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center' },
    goalTitle: { ...T.bodyB, fontSize: 15, color: V4.ink },
    goalSub: { ...T.small, color: V4.ink2, marginTop: 2 },
    pct: { ...T.num, fontSize: 20, lineHeight: 26, color: V4.ink, fontVariant: ['tabular-nums'] },
    bar: { marginTop: 14 },
    actions: { flexDirection: 'row', gap: 6, marginTop: 14 },
    action: {
        flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4,
        minHeight: 38, borderRadius: 12, borderCurve: 'continuous', backgroundColor: V4.surface,
    },
    actionText: { ...T.caption, fontWeight: '700', color: V4.ink2 },

    linkRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 14 },
    linkIcon: { width: 34, height: 34, borderRadius: 11, backgroundColor: V4.surface, alignItems: 'center', justifyContent: 'center' },
    divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: V4.line },
});
