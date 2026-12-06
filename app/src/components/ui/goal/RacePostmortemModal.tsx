import React from 'react';
import { ActivityIndicator, Modal, ScrollView, StatusBar, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeIn, FadeInDown, ZoomIn } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Stop, Text as SvgText } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { GoalHeatmapResponse, RaceResultReport } from '@/types/goal';
import Button from '@components/v4/Button';
import Card from '@components/v4/Card';
import IconButton from '@components/v4/IconButton';
import StreamText from '@components/v4/StreamText';
import Aura from '@components/v4/Aura';
import Kart from '@components/race/Kart';
import { CardTitle } from '@components/coach/CoachTabs';
import { useSupervisor } from '@/context/SupervisorContext';
import { useVehicleLevel } from '@hooks/goal/useVehicleLevel';
import Sky from './Sky';
import { StatTiles } from './parts';
import { L4, T, V4 } from '@/constants/v4';

interface Props {
    visible: boolean;
    report: RaceResultReport | null;
    loading: boolean;
    onClose: () => void;
    /** 있으면 아래에 '퍼스널 리포트' 버튼이 붙는다 — 내 레이스일 때만 */
    onOpenReport?: () => void;
    openingReport?: boolean;
    /** 있으면 날짜별 LAP 칸을 그린다 */
    heatmap?: GoalHeatmapResponse | null;
}

const HERO = 330;
const rise = (i: number) => FadeInDown.delay(80 + i * 70).springify().damping(18).stiffness(170);

const STATUS_TITLE: Record<RaceResultReport['status'], string> = {
    COMPLETED: '완주 성공',
    PARTIAL: '부분 달성',
    FAILED: '레이스 종료',
};

/** 큰 퍼센트 — 빨강에서 산호빛으로 번지는 글자 */
function GradientNumber({ value }: { value: string }) {
    const w = Math.max(120, value.length * 44);
    return (
        <Svg width={w} height={74} accessibilityLabel={value}>
            <Defs>
                <LinearGradient id="raceRate" x1="0" y1="0" x2="1" y2="1">
                    <Stop offset="0" stopColor={V4.redDeep} />
                    <Stop offset="1" stopColor={V4.coral} />
                </LinearGradient>
            </Defs>
            <SvgText x={w / 2} y={62} textAnchor="middle" fontSize={64} fontFamily="WantedSans-Bold" letterSpacing={-2.5} fill="url(#raceRate)">
                {value}
            </SvgText>
        </Svg>
    );
}

/** 날짜마다 한 칸. 다 한 날은 빨강, 조금 한 날은 연한 빨강, 못 한 날은 회색 */
function LapGrid({ heatmap }: { heatmap: GoalHeatmapResponse }) {
    const days = [...heatmap.days].sort((a, b) => a.date.localeCompare(b.date));
    return (
        <View style={styles.grid}>
            {days.map((d, i) => {
                const tone = d.future
                    ? styles.cellFuture
                    : d.completionRate >= 100
                        ? styles.cellDone
                        : d.completedTaskCount > 0
                            ? styles.cellPart
                            : styles.cellOff;
                return (
                    <Animated.View
                        key={d.date}
                        entering={ZoomIn.delay(300 + Math.min(i, 40) * 12).springify().damping(14)}
                        style={[styles.cell, tone]}
                    />
                );
            })}
        </View>
    );
}

/** 레이스가 끝난 뒤의 결과. 노을 머리 위에 차가 서 있고, 숫자 카드가 그 위로 겹쳐 올라온다 */
export function RacePostmortemModal({ visible, report, loading, onClose, onOpenReport, openingReport, heatmap }: Props) {
    const insets = useSafeAreaInsets();
    const { supervisor } = useSupervisor();
    const level = useVehicleLevel(visible);
    const rate = report ? Math.round(report.finalCompletionRate) : 0;

    return (
        <Modal visible={visible} animationType="slide" onRequestClose={onClose} presentationStyle="fullScreen">
            <View style={styles.root}>
                <StatusBar barStyle={report ? 'light-content' : 'dark-content'} animated />
                {!report && <Aura height={insets.top + 300} />}

                {loading && (
                    <Animated.View entering={FadeIn.duration(220)} style={styles.center}>
                        <ActivityIndicator color={V4.red} />
                        <Text style={styles.centerText}>레이스 결과를 정리하고 있어요...</Text>
                    </Animated.View>
                )}

                {!loading && !report && (
                    <Animated.View entering={FadeIn.duration(220)} style={styles.center}>
                        <Ionicons name="alert-circle-outline" size={36} color={V4.ink4} />
                        <Text style={styles.centerText}>결과를 불러오지 못했어요</Text>
                    </Animated.View>
                )}

                {!loading && report && (
                    <ScrollView
                        showsVerticalScrollIndicator={false}
                        contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 16) + 16 }}
                    >
                        <View style={[styles.hero, { paddingTop: insets.top + 52 }]}>
                            <Sky height={HERO + insets.top} rounded={36} />
                            <Animated.Text entering={rise(0)} style={styles.eyebrow}>Race result</Animated.Text>
                            <Animated.Text entering={rise(1)} style={styles.heroTitle}>{STATUS_TITLE[report.status]}</Animated.Text>
                            <Animated.Text entering={rise(2)} style={styles.goalTitle} numberOfLines={2}>{report.goalTitle}</Animated.Text>
                            <Animated.View entering={FadeInDown.delay(260).springify().damping(16)} style={styles.car}>
                                <Kart driver={supervisor} level={level} width={170} still={report.status !== 'COMPLETED'} />
                            </Animated.View>
                        </View>

                        <View style={styles.body}>
                            <Animated.View entering={rise(3)}>
                                <Card padding={20}>
                                    <View style={styles.rateBox}>
                                        <GradientNumber value={`${rate}%`} />
                                        <Text style={styles.rateLabel}>최종 달성률</Text>
                                    </View>
                                    <StatTiles
                                        tone="soft"
                                        items={[
                                            { value: `${report.successfulCheckins}회`, label: '총 체크인' },
                                            { value: `${report.longestStreak}일`, label: '최장 연속' },
                                            { value: `${report.activeDays}일`, label: '참여일' },
                                        ]}
                                    />
                                </Card>
                            </Animated.View>

                            <Animated.View entering={rise(4)}>
                                <Card padding={20}>
                                    <CardTitle icon="flag" color="#14B8A6" title="LAP 기록" />
                                    {!!heatmap && heatmap.days.length > 0 && <LapGrid heatmap={heatmap} />}
                                    <Text style={styles.lapFoot}>
                                        참여일 {report.activeDays}일 / {report.totalDays}일
                                        {report.aiRedesignCount > 0 ? ` · AI 재설계 ${report.aiRedesignCount}회` : ''}
                                    </Text>
                                </Card>
                            </Animated.View>

                            {report.topFailureReasons.length > 0 && (
                                <Animated.View entering={rise(5)}>
                                    <Card padding={20}>
                                        <CardTitle icon="alert-circle" title="주요 장애물" />
                                        {report.topFailureReasons.map((reason, idx) => (
                                            <View key={idx} style={[styles.reasonRow, idx > 0 && styles.divider]}>
                                                <Text style={styles.reasonNum}>{idx + 1}</Text>
                                                <Text style={styles.reasonText}>{reason}</Text>
                                            </View>
                                        ))}
                                    </Card>
                                </Animated.View>
                            )}

                            <Animated.View entering={rise(6)}>
                                <Card padding={20} style={styles.aiCard}>
                                    <Aura height={200} strength={0.8} fade={null} />
                                    <Text style={styles.aiLabel}>AI 감독관 · 다음 레이스 전략</Text>
                                    <StreamText
                                        text={report.nextActionRecommendation}
                                        style={styles.aiText}
                                        delay={600}
                                        maxDuration={1400}
                                    />
                                    {!!report.encouragementMessage && (
                                        <Text style={styles.encourage}>{report.encouragementMessage}</Text>
                                    )}
                                    {onOpenReport && (
                                        <Button
                                            label={openingReport ? '리포트를 쓰는 중...' : '퍼스널 완주 리포트 보기'}
                                            loading={openingReport}
                                            onPress={onOpenReport}
                                            style={styles.reportBtn}
                                        />
                                    )}
                                </Card>
                            </Animated.View>

                            <Animated.View entering={rise(7)}>
                                <Button
                                    label="다음 레이스 준비하기"
                                    variant={onOpenReport ? 'secondary' : 'primary'}
                                    onPress={onClose}
                                />
                            </Animated.View>
                        </View>
                    </ScrollView>
                )}

                <View style={[styles.close, { top: insets.top + 6 }]}>
                    <IconButton icon="close" color={report && !loading ? V4.onRed : V4.ink} onPress={onClose} />
                </View>
            </View>
        </Modal>
    );
}

const styles = StyleSheet.create({
    root: { flex: 1, backgroundColor: V4.page },
    close: { position: 'absolute', left: 12 },

    center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, paddingBottom: 60 },
    centerText: { ...T.small, color: V4.ink3 },

    hero: { alignItems: 'center', paddingBottom: 60 },
    eyebrow: { ...T.caption, fontSize: 12, color: '#FFFFFFE0' },
    heroTitle: { ...T.hero, fontSize: 32, lineHeight: 40, color: V4.onRed, marginTop: 6 },
    goalTitle: { ...T.body, color: '#FFFFFFEB', textAlign: 'center', marginTop: 6, paddingHorizontal: 32 },
    car: { marginTop: 14 },

    body: { paddingHorizontal: L4.pad, gap: 14, marginTop: -42 },

    rateBox: { alignItems: 'center', marginBottom: 16 },
    rateLabel: { ...T.small, color: V4.ink2, marginTop: -2 },

    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
    cell: { width: '12.4%', aspectRatio: 1.25, borderRadius: 8, borderCurve: 'continuous' },
    cellDone: { backgroundColor: V4.red },
    cellPart: { backgroundColor: V4.redTint },
    cellOff: { backgroundColor: V4.surface2 },
    cellFuture: { backgroundColor: V4.surface },
    lapFoot: { ...T.small, color: V4.ink2, marginTop: 12 },

    reasonRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 11 },
    divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: V4.line },
    reasonNum: { ...T.bodyB, color: V4.red, width: 14 },
    reasonText: { flex: 1, ...T.body, color: V4.ink2 },

    aiCard: { overflow: 'hidden', gap: 10 },
    aiLabel: { ...T.caption, fontSize: 12, color: V4.red },
    aiText: { ...T.body, color: V4.ink },
    encourage: { ...T.small, color: V4.ink3 },
    reportBtn: { marginTop: 6 },
});
