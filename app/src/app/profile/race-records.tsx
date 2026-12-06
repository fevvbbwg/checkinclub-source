import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import goalService from '@services/goalService';
import { GoalResponse } from '@/types/goal';
import Screen from '@components/v4/Screen';
import Card from '@components/v4/Card';
import Press from '@components/v4/Press';
import Progress from '@components/v4/Progress';
import MorphText from '@components/v4/MorphText';
import Kart from '@components/race/Kart';
import { clampLevel } from '@components/race/carShapes';
import dashboardService from '@services/dashboardService';
import { useSupervisor } from '@/context/SupervisorContext';
import { T, V4 } from '@/constants/v4';

const rise = (i: number) => FadeInDown.delay(60 + Math.min(i, 8) * 60).springify().damping(18).stiffness(170);

export default function RaceRecordsScreen() {
    const [loading, setLoading] = useState(true);
    const [active, setActive] = useState<GoalResponse[]>([]);
    const [archived, setArchived] = useState<GoalResponse[]>([]);
    const [level, setLevel] = useState(1);
    const { supervisor } = useSupervisor();

    useEffect(() => {
        let alive = true;
        dashboardService.getDashboard().then((d) => alive && setLevel(clampLevel(d.vehicleLevel))).catch(() => {});
        (async () => {
            try {
                const [a, ar] = await Promise.all([
                    goalService.getMyGoals().catch(() => []),
                    goalService.getArchivedGoals().catch(() => []),
                ]);
                if (!alive) return;
                setActive(Array.isArray(a) ? a : []);
                setArchived(Array.isArray(ar) ? ar : []);
            } finally {
                if (alive) setLoading(false);
            }
        })();
        return () => { alive = false; };
    }, []);

    const today = new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const ongoing = active.filter((g) => g.status !== 'COMPLETED' && (!g.targetDate || g.targetDate >= today));
    const endedFromActive = active.filter((g) => g.status === 'COMPLETED' || (g.targetDate != null && g.targetDate < today));

    const pastMap = new Map<number, GoalResponse>();
    [...endedFromActive, ...archived].forEach((g) => pastMap.set(g.goalId, g));
    const past = Array.from(pastMap.values()).sort((a, b) => (b.targetDate ?? '').localeCompare(a.targetDate ?? ''));

    const all = [...ongoing, ...past];
    const completed = past.filter((g) => g.status === 'COMPLETED' || (g.checkInRate ?? 0) >= 100);
    const avg = all.length ? Math.round(all.reduce((s, g) => s + (g.completionRate ?? 0), 0) / all.length) : 0;

    const open = (goalId: number) =>
        router.push({ pathname: '/goal/[goalId]/GoalRaceScreen', params: { goalId: String(goalId) } });

    return (
        <Screen showBack aura title="내 레이스 현황">
            {loading ? (
                <View style={styles.center}>
                    <ActivityIndicator color={V4.red} />
                </View>
            ) : (
                <>
                    <Animated.View entering={rise(0)} style={styles.summary}>
                        <Summary n={ongoing.length} label="진행 중" />
                        <Summary n={completed.length} label="완료" />
                        <Summary n={avg} label="평균 달성률" suffix="%" />
                    </Animated.View>

                    <Text style={styles.section}>진행 중인 레이스</Text>
                    {ongoing.length === 0 ? (
                        <Animated.View entering={rise(1)}>
                            <Card style={styles.empty}>
                                <Ionicons name="flag-outline" size={28} color={V4.ink4} />
                                <Text style={styles.emptyText}>진행 중인 레이스가 없어요.</Text>
                            </Card>
                        </Animated.View>
                    ) : (
                        <Animated.View entering={rise(1)}>
                            {/* 레이스마다 내 감독관이 내 차에 타고 달린다 */}
                            <Card padding={8}>
                                {ongoing.map((g, i) => {
                                    const pct = Math.max(0, Math.min(100, Math.round(g.completionRate ?? 0)));
                                    const dday = g.dDayLabel || (g.daysRemaining != null && g.daysRemaining >= 0 ? `D-${g.daysRemaining}` : '진행 중');
                                    return (
                                        <Press key={g.goalId} scale={0.98} onPress={() => open(g.goalId)} style={styles.raceRow}>
                                            <Kart driver={supervisor} level={level} width={84} still delay={i * 80} />
                                            <View style={styles.flex}>
                                                <Text style={styles.goalTitle} numberOfLines={1}>{g.title}</Text>
                                                <Text style={styles.date}>{dday}</Text>
                                                <Progress percent={pct} height={6} delay={160 + Math.min(i, 8) * 70} style={styles.bar} />
                                            </View>
                                        </Press>
                                    );
                                })}
                            </Card>
                        </Animated.View>
                    )}

                    {past.length > 0 && (
                        <>
                            <Text style={[styles.section, styles.sectionGap]}>지난 레이스</Text>
                            <Animated.View entering={rise(2)}>
                                <Card padding={0}>
                                    {past.map((g, i) => {
                                        const done = g.status === 'COMPLETED' || (g.checkInRate ?? 0) >= 100;
                                        return (
                                            <Press
                                                key={g.goalId}
                                                scale={0.98}
                                                onPress={() => open(g.goalId)}
                                                style={[styles.pastRow, i > 0 && styles.divider]}
                                            >
                                                <View style={styles.flex}>
                                                    <Text style={styles.pastTitle} numberOfLines={1}>{g.title}</Text>
                                                    <Text style={styles.date}>
                                                        {`${done ? '완주' : '레이스 종료'} · ${Math.round(g.completionRate ?? 0)}%`}
                                                    </Text>
                                                </View>
                                                <Ionicons name="chevron-forward" size={16} color={V4.ink4} />
                                            </Press>
                                        );
                                    })}
                                </Card>
                            </Animated.View>
                        </>
                    )}
                </>
            )}
        </Screen>
    );
}

function Summary({ n, label, suffix }: { n: number; label: string; suffix?: string }) {
    return (
        <Card padding={14} style={styles.summaryItem}>
            <View style={styles.summaryValue}>
                <MorphText value={n} style={styles.summaryNum} />
                {!!suffix && <Text style={styles.summaryUnit}>{suffix}</Text>}
            </View>
            <Text style={styles.summaryLabel}>{label}</Text>
        </Card>
    );
}

const styles = StyleSheet.create({
    flex: { flex: 1 },
    center: { alignItems: 'center', paddingVertical: 60 },

    summary: { flexDirection: 'row', gap: 10 },
    summaryItem: { flex: 1, gap: 2 },
    summaryValue: { flexDirection: 'row', alignItems: 'flex-end', gap: 1 },
    summaryNum: { ...T.num, fontSize: 22, lineHeight: 27, color: V4.ink },
    summaryUnit: { ...T.bodyB, color: V4.ink, marginBottom: 2 },
    summaryLabel: { ...T.caption, color: V4.ink3 },

    section: { ...T.h, color: V4.ink, marginTop: 10 },
    sectionGap: { marginTop: 14 },

    empty: { alignItems: 'center', gap: 10, paddingVertical: 30 },
    emptyText: { ...T.body, color: V4.ink3 },

    raceRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 6, paddingVertical: 8 },
    goalTitle: { ...T.bodyB, color: V4.ink },
    date: { ...T.small, color: V4.ink3, marginTop: 2 },
    bar: { marginTop: 8 },

    divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: V4.line },
    pastRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18, paddingVertical: 16 },
    pastTitle: { ...T.bodyB, color: V4.ink },
});
