import React, { useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import Card from '@components/v4/Card';
import Progress from '@components/v4/Progress';
import Supervisor from '@components/supervisor/Supervisor';
import { useSupervisor } from '@/context/SupervisorContext';
import { streakRuns } from '@utils/checkinSummary';
import type { CheckInFeedItem, GoalResponse } from '@/types/goal';
import { R4, T, V4 } from '@/constants/v4';
import { CardHead, EmptyCard, md } from './recordKit';

const ROW = 84;
const TOP = 34;
const SIDE = 0.27;

type Pill = { text: string; tone: 'ok' | 'acc' | 'mute' };

function pillOf(g: GoalResponse): Pill {
    const rate = Math.round(g.completionRate ?? 0);
    if (g.status === 'COMPLETED') return { text: `완주 ${rate}%`, tone: 'ok' };
    if (g.status === 'GOAL_ACTIVE') return { text: '진행 중', tone: 'acc' };
    if (g.status === 'PAUSED') return { text: '쉬는 중', tone: 'mute' };
    return { text: '미완주', tone: 'mute' };
}

function monthLabel(date: string, year: number) {
    const [y, m] = (date || '').slice(0, 7).split('-').map(Number);
    if (!y || !m) return '';
    return y === year ? `${m}월` : `${String(y).slice(2)}년 ${m}월`;
}

/** 여정 맵 — 시작한 순서대로 목표를 한 길 위에 놓는다. 길 끝에 지금의 내 감독관 */
export function JourneyMap({ goals }: { goals: GoalResponse[] | null }) {
    const { supervisor } = useSupervisor();
    const [w, setW] = useState(0);
    const year = new Date().getFullYear();
    const list = useMemo(
        () => [...(goals ?? [])].sort((a, b) => (a.startDate || a.createdAt || '').localeCompare(b.startDate || b.createdAt || '')),
        [goals],
    );

    if (goals === null) return <ActivityIndicator color={V4.red} style={styles.spinner} />;
    if (list.length === 0) {
        return <EmptyCard icon="map-outline" title="아직 지나온 목표가 없어요" sub="목표를 시작하면 여기에 길이 생겨요" />;
    }

    const height = TOP + list.length * ROW + 70;
    const pts = list.map((_, i) => ({ x: w * (i % 2 === 0 ? SIDE : 1 - SIDE), y: TOP + i * ROW + 30 }));
    let d = '';
    if (w > 0) {
        d = `M${pts[0].x} ${TOP - 16} L${pts[0].x} ${pts[0].y}`;
        for (let i = 1; i < pts.length; i += 1) {
            const a = pts[i - 1];
            const b = pts[i];
            const k = (b.y - a.y) * 0.55;
            d += ` C${a.x} ${a.y + k} ${b.x} ${b.y - k} ${b.x} ${b.y}`;
        }
        const last = pts[pts.length - 1];
        d += ` C${last.x} ${last.y + 30} ${w / 2} ${last.y + 24} ${w / 2} ${last.y + 52}`;
    }

    return (
        <View style={styles.stack}>
            <Text style={styles.eyebrow}>지나온 목표를 한 길로</Text>
            <Card padding={0}>
                <View style={{ height }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
                    {w > 0 && (
                        <Animated.View entering={FadeIn.duration(500)} style={StyleSheet.absoluteFill}>
                            <Svg width={w} height={height}>
                                <Path d={d} stroke={V4.surface2} strokeWidth={22} fill="none" strokeLinecap="round" />
                                <Path d={d} stroke={V4.ink4} strokeWidth={1.4} strokeDasharray="4 5" fill="none" />
                                {pts.map((p, i) => (
                                    <Circle key={i} cx={p.x} cy={p.y} r={6} fill={V4.red} stroke={V4.bg} strokeWidth={2} />
                                ))}
                            </Svg>
                        </Animated.View>
                    )}

                    {w > 0 && list.map((g, i) => {
                        const left = i % 2 === 0;
                        const pill = pillOf(g);
                        return (
                            <Animated.View
                                key={g.goalId}
                                entering={i < 10 ? ZoomIn.delay(150 + i * 90).springify().damping(16) : undefined}
                                style={[
                                    styles.label,
                                    { top: pts[i].y - 34 },
                                    left ? { left: pts[i].x + 20 } : { right: w - pts[i].x + 20, alignItems: 'flex-end' },
                                ]}
                            >
                                <Text style={styles.month}>{monthLabel(g.startDate || g.createdAt, year)}</Text>
                                <Text style={styles.title} numberOfLines={1}>{g.title}</Text>
                                <View style={[styles.pill, !left && styles.pillEnd, pill.tone === 'ok' && styles.pillOk, pill.tone === 'acc' && styles.pillAcc]}>
                                    <Text style={[styles.pillText, pill.tone === 'ok' && styles.pillTextOk, pill.tone === 'acc' && styles.pillTextAcc]}>
                                        {pill.text}
                                    </Text>
                                </View>
                            </Animated.View>
                        );
                    })}

                    {w > 0 && (
                        <Animated.View
                            entering={ZoomIn.delay(250 + list.length * 90).springify().damping(12)}
                            style={[styles.here, { top: pts[pts.length - 1].y + 40, left: w / 2 - 28 }]}
                            accessibilityLabel="지금 여기"
                        >
                            <Supervisor config={supervisor} size={56} mood="happy" interactive={false} />
                        </Animated.View>
                    )}
                </View>
            </Card>
        </View>
    );
}

/** 연속 — 가장 길게 이어 간 구간부터 */
export function StreakRuns({ items }: { items: CheckInFeedItem[] }) {
    const runs = useMemo(() => streakRuns(items).filter((r) => r.days >= 2).slice(0, 8), [items]);
    if (runs.length === 0) {
        return <EmptyCard icon="flame-outline" title="아직 이어 간 구간이 없어요" sub="이틀 연속 체크인하면 여기에 쌓여요" />;
    }
    const best = runs[0].days;
    return (
        <Card>
            <CardHead icon="flame" color={V4.coral} title="연속 기록" right={<Text style={styles.best}>최장 {best}일</Text>} />
            {runs.map((r, i) => (
                <View key={r.start} style={[styles.run, i > 0 && styles.runGap]}>
                    <View style={styles.runHead}>
                        <Text style={styles.runRange}>{md(r.start)} – {md(r.end)}</Text>
                        <Text style={styles.runDays}>{r.days}일</Text>
                    </View>
                    <Progress percent={(r.days / best) * 100} height={7} delay={100 + i * 50} />
                </View>
            ))}
        </Card>
    );
}

const styles = StyleSheet.create({
    stack: { gap: 10 },
    spinner: { marginTop: 40 },
    eyebrow: { ...T.small, color: V4.ink2 },
    label: { position: 'absolute', maxWidth: '58%', gap: 2 },
    month: { ...T.caption, color: V4.ink3 },
    title: { ...T.bodyB, color: V4.ink },
    pill: {
        alignSelf: 'flex-start', marginTop: 3, borderRadius: R4.full,
        paddingHorizontal: 9, paddingVertical: 3, backgroundColor: V4.surface,
    },
    pillEnd: { alignSelf: 'flex-end' },
    pillOk: { backgroundColor: 'rgba(31,175,98,0.12)' },
    pillAcc: { backgroundColor: V4.redSoft },
    pillText: { ...T.caption, color: V4.ink2 },
    pillTextOk: { color: V4.ok },
    pillTextAcc: { color: V4.red },
    here: { position: 'absolute' },

    best: { ...T.bodyB, color: V4.ink },
    run: { gap: 6 },
    runGap: { marginTop: 14 },
    runHead: { flexDirection: 'row', justifyContent: 'space-between' },
    runRange: { ...T.small, color: V4.ink2 },
    runDays: { ...T.bodyB, color: V4.ink },
});
