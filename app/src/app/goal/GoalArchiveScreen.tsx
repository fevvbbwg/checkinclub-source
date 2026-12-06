import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useArchivedGoals } from '@hooks/goal/useArchivedGoals';
import { useVehicleLevel } from '@hooks/goal/useVehicleLevel';
import { GoalResponse } from '@/types/goal';
import Screen from '@components/v4/Screen';
import Card from '@components/v4/Card';
import Press from '@components/v4/Press';
import Kart from '@components/race/Kart';
import { koDate } from '@components/ui/goal/parts';
import { useSupervisor } from '@/context/SupervisorContext';
import { R4, T, V4 } from '@/constants/v4';

const rise = (i: number) => FadeInDown.delay(60 + Math.min(i, 8) * 60).springify().damping(18).stiffness(170);

/** 완주는 초록, 부분 달성은 연한 빨강, 미완주는 회색 — 지난 일에 경고색을 칠하지 않는다 */
function rateMeta(goal: GoalResponse) {
    const rate = goal.completionRate ?? 0;
    if (goal.status === 'COMPLETED' || rate >= 100) return { text: '완주', tone: 'ok' as const };
    if (rate >= 50) return { text: '부분 달성', tone: 'red' as const };
    return { text: '미완주', tone: 'off' as const };
}

function ArchiveRow({ goal, first }: { goal: GoalResponse; first: boolean }) {
    const meta = rateMeta(goal);
    const pct = Math.round(goal.completionRate ?? 0);
    const ended = koDate(goal.targetDate);

    return (
        <Press
            scale={0.98}
            onPress={() => router.push({ pathname: '/goal/[goalId]/GoalRaceScreen', params: { goalId: String(goal.goalId) } })}
            style={[styles.row, !first && styles.divider]}
            accessibilityRole="button"
        >
            <View style={styles.flex}>
                <Text style={styles.title} numberOfLines={2}>{goal.title}</Text>
                <Text style={styles.sub}>{ended ? `${ended} 종료 · ` : ''}달성률 {pct}%</Text>
            </View>
            <View style={[styles.badge, meta.tone === 'ok' && styles.badgeOk, meta.tone === 'red' && styles.badgeRed]}>
                <Text style={[styles.badgeText, meta.tone === 'ok' && styles.badgeTextOk, meta.tone === 'red' && styles.badgeTextRed]}>
                    {meta.text}
                </Text>
            </View>
        </Press>
    );
}

export default function GoalArchiveScreen() {
    const { goals, loading, reload } = useArchivedGoals();
    const { supervisor } = useSupervisor();
    const level = useVehicleLevel();
    const someUndone = goals.some((g) => rateMeta(g).tone !== 'ok');

    return (
        <Screen
            showBack
            aura
            title="지난 레이스"
            subtitle={goals.length > 0 ? `총 ${goals.length}개` : undefined}
            refreshing={loading}
            onRefresh={reload}
        >
            {loading && goals.length === 0 ? (
                <View style={styles.loading}><ActivityIndicator color={V4.red} /></View>
            ) : (
                <>
                    <Animated.View entering={FadeInDown.delay(40).springify().damping(16)} style={styles.hero}>
                        <View style={styles.glow} />
                        <Kart driver={supervisor} level={level} width={210} />
                    </Animated.View>

                    {goals.length === 0 ? (
                        <Animated.View entering={rise(1)}>
                            <Card style={styles.empty}>
                                <Ionicons name="trophy-outline" size={30} color={V4.ink4} />
                                <Text style={styles.emptyTitle}>아직 끝난 레이스가 없어요</Text>
                                <Text style={styles.emptySub}>목표 기간이 끝나면 여기에 모여요</Text>
                            </Card>
                        </Animated.View>
                    ) : (
                        <Animated.View entering={rise(1)}>
                            <Card padding={0}>
                                {goals.map((g, i) => <ArchiveRow key={g.goalId} goal={g} first={i === 0} />)}
                            </Card>
                        </Animated.View>
                    )}

                    {someUndone && (
                        <Animated.Text entering={rise(2)} style={styles.foot}>다음엔 더 잘할 수 있어요</Animated.Text>
                    )}
                </>
            )}
        </Screen>
    );
}

const styles = StyleSheet.create({
    flex: { flex: 1 },
    loading: { paddingVertical: 60, alignItems: 'center' },

    hero: { alignItems: 'center', justifyContent: 'center', height: 170, marginTop: -6 },
    glow: { position: 'absolute', width: 220, height: 220, borderRadius: 110, backgroundColor: V4.redSoft, opacity: 0.8 },

    row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingVertical: 16 },
    divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: V4.line, marginHorizontal: 0 },
    title: { ...T.bodyB, fontSize: 15, color: V4.ink },
    sub: { ...T.small, color: V4.ink2, marginTop: 3 },

    badge: { borderRadius: R4.full, paddingHorizontal: 11, paddingVertical: 5, backgroundColor: V4.surface },
    badgeOk: { backgroundColor: 'rgba(31,175,98,0.12)' },
    badgeRed: { backgroundColor: V4.redSoft },
    badgeText: { ...T.caption, fontSize: 12, color: V4.ink2 },
    badgeTextOk: { color: V4.ok },
    badgeTextRed: { color: V4.red },

    foot: { ...T.small, color: V4.ink3, marginTop: 4, paddingHorizontal: 2 },

    empty: { alignItems: 'center', gap: 8, paddingVertical: 36 },
    emptyTitle: { ...T.bodyB, color: V4.ink, marginTop: 4 },
    emptySub: { ...T.small, color: V4.ink3 },
});
