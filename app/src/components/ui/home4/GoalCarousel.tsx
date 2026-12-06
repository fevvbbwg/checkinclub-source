import React, { useEffect, useRef, useState } from 'react';
import { NativeScrollEvent, NativeSyntheticEvent, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useReducedMotion } from 'react-native-reanimated';
import Kart, { kartGround, kartHeight } from '@components/race/Kart';
import Press from '@components/v4/Press';
import Progress from '@components/v4/Progress';
import { useSupervisor } from '@/context/SupervisorContext';
import type { GoalResponse, TodayTask } from '@/types/goal';
import { L4, R4, S4, T, V4 } from '@/constants/v4';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

const GAP = 10;
const AUTO_MS = 3500;
const PAUSE_MS = 6000;

function icon(category?: string | null): IconName {
    const c = category ?? '';
    if (/운동|건강/.test(c)) return 'barbell';
    if (/시험|자격/.test(c)) return 'ribbon';
    if (/공부|영어|독서/.test(c)) return 'book';
    if (/개발|커리어|일/.test(c)) return 'briefcase';
    return 'leaf';
}

function elapsed(goal: GoalResponse) {
    const s = new Date(goal.startDate).getTime();
    const e = new Date(goal.targetDate).getTime();
    if (!(e > s)) return 0;
    return Math.max(0, Math.min(100, Math.round(((Date.now() - s) / (e - s)) * 100)));
}

function GoalCard({ goal, next, count, width, level, onCheckIn }: {
    goal: GoalResponse;
    next?: TodayTask;
    count: number;
    width: number;
    level?: number;
    onCheckIn: (t: TodayTask) => void;
}) {
    const { supervisor } = useSupervisor();
    const [laneW, setLaneW] = useState(0);
    const period = elapsed(goal);
    const rate = Math.round((goal.checkInRate ?? 0) * 10) / 10;
    const open = () => router.push({ pathname: '/goal/[goalId]/GoalRaceScreen', params: { goalId: String(goal.goalId) } } as any);
    const kartW = 84;

    return (
        <Press scale={0.98} onPress={open} style={[styles.card, { width }]}>
            <View style={styles.head}>
                <View style={styles.tile}><Ionicons name={icon(goal.category)} size={18} color={V4.red} /></View>
                <Text style={styles.category} numberOfLines={1}>{goal.category ?? '목표'}</Text>
                <Text style={styles.dday}>{goal.dDayLabel || `D-${goal.daysRemaining}`}</Text>
            </View>
            <Text style={styles.title} numberOfLines={2}>{goal.title}</Text>

            <View style={styles.lane} onLayout={(e) => setLaneW(e.nativeEvent.layout.width)}>
                <View style={styles.road} />
                <View style={[styles.roadOn, { width: `${period}%` }]} />
                <Kart driver={supervisor} level={level} width={kartW} still style={[styles.kart, { bottom: kartGround(level, kartW) - kartHeight(kartW), left: Math.max(0, (laneW - kartW) * (period / 100)) }]} />
                <Ionicons name="flag" size={16} color={V4.ink} style={styles.flag} />
            </View>

            <View style={styles.metric}><Text style={styles.metricLabel}>기간</Text><Text style={styles.metricValue}>{period}%</Text></View>
            <Progress percent={period} height={5} />
            <View style={styles.metric}><Text style={styles.metricLabel}>체크인률</Text><Text style={styles.metricValue}>{rate}%</Text></View>
            <Progress percent={rate} height={5} delay={100} />

            <View style={styles.foot}>
                <View style={styles.flex}>
                    <Text style={styles.footSub}>{next ? `오늘 남은 일 ${count}개` : '오늘 할 일 없음'}</Text>
                    <Text style={styles.footTitle} numberOfLines={1}>{next ? `다음: ${next.title}` : '코스를 살펴볼까요'}</Text>
                </View>
                {next ? (
                    <Press scale={0.94} onPress={() => onCheckIn(next)} style={styles.go} accessibilityLabel={`${next.title} 체크인`}>
                        <Text style={styles.goText}>체크인</Text>
                    </Press>
                ) : (
                    <Ionicons name="chevron-forward" size={18} color={V4.ink3} />
                )}
            </View>
        </Press>
    );
}

export default function GoalCarousel({ goals, tasks, level, onCheckIn }: {
    goals: GoalResponse[];
    tasks: TodayTask[];
    /** 차량 레벨 */
    level?: number;
    onCheckIn: (t: TodayTask) => void;
}) {
    const { width: W } = useWindowDimensions();
    const reduced = useReducedMotion();
    const ref = useRef<React.ComponentRef<typeof ScrollView>>(null);
    const [active, setActive] = useState(0);
    const touched = useRef(0);
    const activeRef = useRef(0);
    const cardW = W - L4.pad * 2 - 24;
    const step = cardW + GAP;
    const side = (W - cardW) / 2;

    useEffect(() => {
        if (reduced || goals.length < 2) return;
        const id = setInterval(() => {
            if (Date.now() - touched.current < PAUSE_MS) return;
            const n = (activeRef.current + 1) % goals.length;
            ref.current?.scrollTo({ x: n * step, animated: true });
        }, AUTO_MS);
        return () => clearInterval(id);
    }, [goals.length, step, reduced]);

    const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
        const i = Math.max(0, Math.min(goals.length - 1, Math.round(e.nativeEvent.contentOffset.x / step)));
        if (i !== activeRef.current) {
            activeRef.current = i;
            setActive(i);
        }
    };

    return (
        <View style={styles.wrap}>
            <ScrollView
                ref={ref}
                horizontal
                showsHorizontalScrollIndicator={false}
                snapToInterval={step}
                decelerationRate="fast"
                scrollEventThrottle={32}
                onScroll={onScroll}
                onScrollBeginDrag={() => { touched.current = Date.now(); }}
                onScrollEndDrag={() => { touched.current = Date.now(); }}
                contentContainerStyle={{ paddingHorizontal: side, gap: GAP, paddingVertical: 6 }}
            >
                {goals.map((g) => {
                    const left = tasks.filter((t) => t.goalId === g.goalId && t.status !== 'COMPLETED');
                    return <GoalCard level={level} key={g.goalId} goal={g} next={left[0]} count={left.length} width={cardW} onCheckIn={onCheckIn} />;
                })}
            </ScrollView>
            {goals.length > 1 && (
                <View style={styles.dots}>
                    {goals.map((g, i) => <View key={g.goalId} style={[styles.dot, i === active && styles.dotOn]} />)}
                </View>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    wrap: { marginHorizontal: -L4.pad, gap: 6 },
    flex: { flex: 1 },
    card: { backgroundColor: V4.bg, borderRadius: R4.card, borderCurve: 'continuous', padding: 16, gap: 6, ...S4.card },
    head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    tile: { width: 34, height: 34, borderRadius: 12, borderCurve: 'continuous', backgroundColor: V4.redSoft, alignItems: 'center', justifyContent: 'center' },
    category: { ...T.small, color: V4.ink2, flex: 1 },
    dday: { ...T.bodyB, color: V4.red, fontVariant: ['tabular-nums'] },
    title: { ...T.h, color: V4.ink, marginTop: 4, minHeight: 44 },
    lane: { height: 58, justifyContent: 'flex-end', marginRight: 22 },
    road: { height: 2, borderRadius: 1, backgroundColor: V4.surface2 },
    roadOn: { position: 'absolute', left: 0, bottom: 0, height: 2, borderRadius: 1, backgroundColor: V4.red },
    kart: { position: 'absolute' },
    flag: { position: 'absolute', right: -20, bottom: 0 },
    metric: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 2 },
    metricLabel: { ...T.caption, color: V4.ink2 },
    metricValue: { ...T.caption, color: V4.ink, fontVariant: ['tabular-nums'] },
    foot: {
        flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8, paddingTop: 10,
        borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: V4.line,
    },
    footSub: { ...T.caption, color: V4.ink3 },
    footTitle: { ...T.small, color: V4.ink },
    go: { minHeight: 38, paddingHorizontal: 14, borderRadius: R4.full, backgroundColor: V4.red, alignItems: 'center', justifyContent: 'center', ...S4.red },
    goText: { ...T.caption, fontSize: 12, color: V4.onRed },
    dots: { flexDirection: 'row', justifyContent: 'center', gap: 5 },
    dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: V4.surface2 },
    dotOn: { width: 18, backgroundColor: V4.red },
});
