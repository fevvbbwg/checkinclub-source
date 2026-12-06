import { clampLevel } from '@components/race/carShapes';
import React, { FC, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
    FadeIn,
    FadeInDown,
    useAnimatedStyle,
    useReducedMotion,
    useSharedValue,
    withDelay,
    withSpring,
} from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { DashboardAnalysisResponse, GoalRateDto, WeeklyCheckinDto } from '../../../types/dashboard';
import Screen from '@components/v4/Screen';
import Card from '@components/v4/Card';
import Button from '@components/v4/Button';
import Progress from '@components/v4/Progress';
import Segment from '@components/v4/Segment';
import MorphText from '@components/v4/MorphText';
import Supervisor from '@components/supervisor/Supervisor';
import { useSupervisor } from '@/context/SupervisorContext';
import { CardHead, CoachCard, KeyRow } from '@components/ui/checkin/recordKit';
import { VEHICLE_LEVELS } from '@/constants/vehicle';
import { R4, Spring, T, V4 } from '@/constants/v4';

interface DashboardContainerProps {
    dashboard: DashboardAnalysisResponse | null;
    loading: boolean;
    refetch: () => Promise<void>;
}

const rise = (i: number) => FadeInDown.delay(60 + Math.min(i, 8) * 60).springify().damping(18).stiffness(170);

const BAR_H = 110;

/** 누적 경험치 → 다음 차의 필요 경험치. 마지막 단계면 그 단계 값 */
function expGoal(exp: number) {
    const next = VEHICLE_LEVELS.find((lv) => lv.requiredExp > exp);
    return next?.requiredExp ?? VEHICLE_LEVELS[VEHICLE_LEVELS.length - 1].requiredExp;
}

/** '수요일' 같은 요일 이름으로 이번 주 그날의 성공률을 찾는다 */
function rateOfDay(weekly: WeeklyCheckinDto[], day?: string) {
    if (!day) return null;
    const hit = weekly.find((w) => (w.day && w.day === day) || (!!w.label && day.startsWith(w.label)));
    return hit ? hit.rate : null;
}

const DashboardContainer: FC<DashboardContainerProps> = ({
                                                             dashboard,
                                                             loading,
                                                             refetch,
                                                         }) => {
    const { supervisor } = useSupervisor();
    const [chartTab, setChartTab] = useState<'count' | 'rate'>('count');

    const weeklyChartData = useMemo(() => {
        if (!dashboard) return [];
        return dashboard.weeklyData ?? [];
    }, [dashboard]);

    if (loading && !dashboard) {
        return (
            <View style={styles.center}>
                <ActivityIndicator color={V4.red} />
                <Text style={styles.centerText}>대시보드를 불러오는 중이에요...</Text>
            </View>
        );
    }

    if (!dashboard) {
        return (
            <View style={styles.center}>
                <Supervisor config={supervisor} size={110} mood="sleepy" />
                <Text style={styles.emptyTitle}>대시보드 데이터를 불러오지 못했어요.</Text>
                <Button label="다시 시도" onPress={refetch} style={styles.retry} />
            </View>
        );
    }

    const exp = dashboard.exp ?? 0;
    const goalExp = expGoal(exp);
    const values = weeklyChartData.map((v) => (chartTab === 'count' ? v.doneCount : v.rate));
    const peak = Math.max(...values, 0);
    const bestRate = rateOfDay(weeklyChartData, dashboard.pattern.bestDay);
    const worstRate = rateOfDay(weeklyChartData, dashboard.pattern.worstDay);

    return (
        <Screen
            aura
            title="내 레이스 분석"
            subtitle={dashboard.recentComment}
            refreshing={loading}
            onRefresh={refetch}
        >
            {/* 차량 — 내 감독관이 운전석 대신 차고를 지킨다 */}
            <Animated.View entering={rise(0)}>
                <Card padding={20}>
                    <View style={styles.vehicleRow}>
                        <Supervisor config={supervisor} size={64} glow={0.5} />
                        <View style={styles.flex}>
                            <View style={styles.lv}>
                                <Text style={styles.lvText}>LV {clampLevel(dashboard.vehicleLevel)}</Text>
                            </View>
                            <Text style={styles.vehicleName}>{dashboard.vehicleName ?? '낡은 카트'}</Text>
                        </View>
                    </View>
                    <View style={styles.expHead}>
                        <Text style={styles.expLabel}>성장 진행도</Text>
                        <Text style={styles.expValue}>
                            {exp.toLocaleString('ko-KR')} / {goalExp.toLocaleString('ko-KR')} EXP
                        </Text>
                    </View>
                    <Progress percent={(exp / Math.max(goalExp, 1)) * 100} height={10} delay={200} />
                </Card>
            </Animated.View>

            <Animated.View entering={rise(1)} style={styles.grid}>
                <Stat value={dashboard.currentStreak} unit="일" label="현재 연속" />
                <Stat value={dashboard.weekSuccessRate} unit="%" label="이번 주 성공률" />
                <Stat value={dashboard.totalCheckins} unit="회" label="총 체크인" />
                <Stat value={dashboard.bestStreak} unit="일" label="최고 기록" />
            </Animated.View>

            {/* 체크인 추이 — 가장 높은 막대만 빨강 */}
            <Animated.View entering={rise(2)}>
                <Card>
                    <Text style={styles.cardTitle}>체크인 추이</Text>
                    <Segment
                        tabs={['체크인 수', '성공률']}
                        active={chartTab === 'count' ? 0 : 1}
                        onChange={(i) => setChartTab(i === 0 ? 'count' : 'rate')}
                        style={styles.segment}
                    />
                    <Animated.View key={chartTab} entering={FadeIn.duration(200)} style={styles.bars}>
                        {weeklyChartData.map((item, index) => {
                            const value = values[index];
                            const maxValue = chartTab === 'count' ? Math.max(peak, 1) : 100;
                            return (
                                <ChartBar
                                    key={`${item.label}-${index}`}
                                    label={item.label}
                                    valueText={chartTab === 'count' ? String(item.doneCount) : `${item.rate}%`}
                                    percent={value > 0 ? Math.max((value / maxValue) * 100, 8) : 3}
                                    hot={value > 0 && value === peak}
                                    delay={index * 50}
                                    id={`dash-${chartTab}-${index}`}
                                />
                            );
                        })}
                    </Animated.View>
                    <Text style={styles.chartNote}>
                        성공 {dashboard.successCount}회 · 실패 {dashboard.failCount}회 · 막대를 누르면 값이 보여요
                    </Text>
                </Card>
            </Animated.View>

            {/* 패턴 */}
            <Animated.View entering={rise(3)}>
                <Card padding={0}>
                    <Text style={[styles.cardTitle, styles.patternTitle]}>패턴 분석</Text>
                    <PatternRow label="가장 잘 지키는 요일" value={dashboard.pattern.bestDay} pill={bestRate} hot />
                    <PatternRow label="가장 자주 놓치는 요일" value={dashboard.pattern.worstDay} pill={worstRate} divider />
                    <PatternRow label="강한 시간대" value={dashboard.pattern.bestTimeRange} divider />
                    <PatternRow label="약한 시간대" value={dashboard.pattern.worstTimeRange} divider />
                    <PatternRow label="최근 2주 평균 달성률" value={`${dashboard.pattern.recentTwoWeekRate}%`} divider />
                    <PatternRow label="3일 이상 흔들린 패턴" value={`${dashboard.pattern.failPatternCount}회`} divider />
                </Card>
            </Animated.View>

            {/* 감독관 리포트 */}
            <Animated.View entering={rise(4)}>
                <CoachCard label={`${supervisor.name} 리포트`} line={dashboard.recentComment || '이번 주 흐름을 읽었어요.'} mood="happy">
                    <View>
                        {!!dashboard.aiGoodPoint && <KeyRow k="잘한 점" v={dashboard.aiGoodPoint} />}
                        {!!dashboard.aiBadPoint && <KeyRow k="개선" v={dashboard.aiBadPoint} />}
                        {!!dashboard.aiStrategy && <KeyRow k="다음" v={dashboard.aiStrategy} />}
                    </View>
                </CoachCard>
            </Animated.View>

            {/* 세부 통계 */}
            <Animated.View entering={rise(5)} style={styles.grid}>
                <Stat value={dashboard.successCount} unit="회" label="성공 수" />
                <Stat value={dashboard.failCount} unit="회" label="실패 수" />
                <Stat value={dashboard.lateCount} unit="회" label="지각 수" />
                <Stat value={dashboard.totalDistance} unit="km" label="총 주행거리" />
            </Animated.View>

            {/* 목표별 달성률 */}
            <Animated.View entering={rise(6)}>
                <Card>
                    <CardHead icon="trophy" color="#E8A400" title="목표별 달성률" />
                    {dashboard.goalRates.length === 0 ? (
                        <Text style={styles.empty}>아직 진행 중인 목표가 없어요.</Text>
                    ) : (
                        dashboard.goalRates.map((goal, i) => (
                            <GoalRateBar key={goal.goalId} goal={goal} index={i} />
                        ))
                    )}
                </Card>
            </Animated.View>

            {/* 히트맵 */}
            <Animated.View entering={rise(7)}>
                <Card>
                    <CardHead icon="grid" color="#16A085" title="활동 히트맵" />
                    {dashboard.heatmap.map((week, weekIndex) => (
                        <Animated.View
                            key={`week-${weekIndex}`}
                            entering={FadeIn.delay(weekIndex * 90).duration(260)}
                            style={styles.heatRow}
                        >
                            {week.map((active, dayIndex) => (
                                <View
                                    key={`cell-${weekIndex}-${dayIndex}`}
                                    style={[styles.heatCell, active ? styles.heatOn : styles.heatOff]}
                                />
                            ))}
                        </Animated.View>
                    ))}
                    <Text style={styles.chartNote}>최근 3주 체크인 흐름이에요.</Text>
                </Card>
            </Animated.View>
        </Screen>
    );
};

function Stat({ value, unit, label }: { value: number; unit: string; label: string }) {
    return (
        <Card padding={16} style={styles.stat}>
            <View style={styles.statRow}>
                <MorphText value={value ?? 0} style={styles.statValue} />
                <Text style={styles.statValue}>{unit}</Text>
            </View>
            <Text style={styles.statLabel}>{label}</Text>
        </Card>
    );
}

/** 막대 하나. 회색 기둥이 바닥에서 스프링으로 솟고, 가장 높은 막대만 빨강 → 산호로 번진다 */
function ChartBar({ label, valueText, percent, hot, delay, id }: {
    label: string; valueText: string; percent: number; hot: boolean; delay: number; id: string;
}) {
    const reduced = useReducedMotion();
    const [shown, setShown] = useState(false);
    const target = (BAR_H * percent) / 100;
    const h = useSharedValue(reduced ? target : 0);
    useEffect(() => {
        h.value = reduced ? target : withDelay(delay, withSpring(target, Spring.gentle));
    }, [target, delay, reduced, h]);
    const fill = useAnimatedStyle(() => ({ height: Math.max(0, h.value) }));

    return (
        <Pressable style={styles.barItem} onPress={() => setShown((v) => !v)} accessibilityLabel={`${label} ${valueText}`}>
            <Text style={[styles.barValue, (hot || shown) && styles.barValueOn]}>{hot || shown ? valueText : ' '}</Text>
            <View style={styles.barTrack}>
                <Animated.View style={[styles.barFill, !hot && styles.barFillOff, fill]}>
                    {hot && (
                        <Svg width="100%" height={BAR_H} style={styles.barSvg}>
                            <Defs>
                                <LinearGradient id={id} x1="0" y1="1" x2="0" y2="0">
                                    <Stop offset="0" stopColor={V4.red} />
                                    <Stop offset="1" stopColor={V4.coral} />
                                </LinearGradient>
                            </Defs>
                            <Rect width="100%" height={BAR_H} fill={`url(#${id})`} />
                        </Svg>
                    )}
                </Animated.View>
            </View>
            <Text style={styles.barLabel}>{label}</Text>
        </Pressable>
    );
}

function PatternRow({ label, value, pill, hot, divider }: {
    label: string; value: string; pill?: number | null; hot?: boolean; divider?: boolean;
}) {
    return (
        <View style={[styles.patternRow, divider && styles.divider]}>
            <View style={styles.flex}>
                <Text style={styles.patternLabel}>{label}</Text>
                <Text style={styles.patternValue}>{value || '아직 몰라요'}</Text>
            </View>
            {pill != null && (
                <View style={[styles.pill, hot && styles.pillHot]}>
                    <Text style={[styles.pillText, hot && styles.pillTextHot]}>{pill}%</Text>
                </View>
            )}
        </View>
    );
}

function GoalRateBar({ goal, index }: { goal: GoalRateDto; index: number }) {
    return (
        <View style={[styles.goalItem, index > 0 && styles.goalGap]}>
            <View style={styles.goalHead}>
                <Text style={styles.goalTitle} numberOfLines={1}>{goal.title}</Text>
                <Text style={styles.goalPct}>{goal.rate}%</Text>
            </View>
            <Progress percent={Math.max(0, Math.min(goal.rate, 100))} height={8} delay={120 + index * 70} />
        </View>
    );
}

const styles = StyleSheet.create({
    flex: { flex: 1 },
    center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14, backgroundColor: V4.page, padding: 24 },
    centerText: { ...T.small, color: V4.ink3 },
    emptyTitle: { ...T.h, color: V4.ink, textAlign: 'center' },
    retry: { width: 160 },

    vehicleRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    lv: { alignSelf: 'flex-start', backgroundColor: V4.redSoft, borderRadius: R4.full, paddingHorizontal: 10, paddingVertical: 4 },
    lvText: { ...T.caption, color: V4.red },
    vehicleName: { ...T.h, color: V4.ink, marginTop: 6 },
    expHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 18, marginBottom: 10 },
    expLabel: { ...T.bodyB, color: V4.ink },
    expValue: { ...T.bodyB, color: V4.ink, fontVariant: ['tabular-nums'] },

    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
    stat: { width: '47%', flexGrow: 1, gap: 2 },
    statRow: { flexDirection: 'row', alignItems: 'flex-end' },
    statValue: { ...T.num, fontSize: 22, lineHeight: 28, color: V4.ink },
    statLabel: { ...T.small, color: V4.ink2 },

    cardTitle: { ...T.h, color: V4.ink },
    segment: { marginTop: 12, marginBottom: 16 },

    bars: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', height: BAR_H + 48 },
    barItem: { flex: 1, alignItems: 'center' },
    barValue: { ...T.caption, color: V4.ink3, marginBottom: 6, fontVariant: ['tabular-nums'] },
    barValueOn: { color: V4.red },
    barTrack: { width: '68%', maxWidth: 30, height: BAR_H, justifyContent: 'flex-end' },
    barFill: { width: '100%', borderRadius: 8, overflow: 'hidden' },
    barFillOff: { backgroundColor: V4.surface2 },
    barSvg: { position: 'absolute', bottom: 0 },
    barLabel: { ...T.caption, color: V4.ink3, marginTop: 8 },
    chartNote: { ...T.small, color: V4.ink3, marginTop: 12 },

    patternTitle: { paddingHorizontal: 18, paddingTop: 18, paddingBottom: 6 },
    patternRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18, paddingVertical: 13 },
    divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: V4.line },
    patternLabel: { ...T.bodyB, color: V4.ink },
    patternValue: { ...T.small, color: V4.ink3, marginTop: 2 },
    pill: { borderRadius: R4.full, paddingHorizontal: 10, paddingVertical: 4, backgroundColor: V4.surface },
    pillHot: { backgroundColor: V4.redSoft },
    pillText: { ...T.caption, color: V4.ink2 },
    pillTextHot: { color: V4.red },

    empty: { ...T.body, color: V4.ink3 },
    goalItem: { gap: 8 },
    goalGap: { marginTop: 16 },
    goalHead: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
    goalTitle: { flex: 1, ...T.bodyB, color: V4.ink },
    goalPct: { ...T.bodyB, color: V4.ink },

    heatRow: { flexDirection: 'row', gap: 8, marginBottom: 8 },
    heatCell: { width: 22, height: 22, borderRadius: 6 },
    heatOn: { backgroundColor: V4.red },
    heatOff: { backgroundColor: V4.surface2 },
});

export default DashboardContainer;
