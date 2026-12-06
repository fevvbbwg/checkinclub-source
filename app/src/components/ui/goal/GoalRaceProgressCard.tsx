import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, ZoomIn } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { getCharacterEmotion } from '@/utils/getCharacterEmotion';
import { AIDesignHistoryItem, GoalFeedResponse, GoalHeatmapResponse } from '@/types/goal';
import VerticalRaceTrack from './VerticalRaceTrack';
import Card from '@components/v4/Card';
import Progress from '@components/v4/Progress';
import MorphText from '@components/v4/MorphText';
import Aura from '@components/v4/Aura';
import { R4, T, V4 } from '@/constants/v4';

type WeekDayStatus = 'completed' | 'today' | 'missed' | 'future' | 'none';

const rise = (i: number) => FadeInDown.delay(60 + i * 60).springify().damping(18).stiffness(170);

function fmtRange(start?: string, end?: string) {
    const one = (v?: string) => {
        if (!v) return '';
        const d = new Date(v);
        return `${d.getMonth() + 1}.${d.getDate()}`;
    };
    const a = one(start);
    const b = one(end);
    return a && b ? `${a} ~ ${b}` : a || b;
}

const getWeekDates = (): string[] => {
    const today = new Date();
    const dow = today.getDay();
    const mondayOffset = dow === 0 ? 6 : dow - 1;
    return Array.from({ length: 7 }, (_, i) => {
        const d = new Date(today);
        d.setDate(today.getDate() - mondayOffset + i);
        return d.toISOString().slice(0, 10);
    });
};

interface Props {
    data: GoalFeedResponse;
    heatmap: GoalHeatmapResponse | null;
    aiHistory?: AIDesignHistoryItem[];
}

function Tile({ label, value, unit, sub, hot }: { label: string; value: string | number; unit?: string; sub: string; hot?: boolean }) {
    return (
        <Card tone="soft" padding={16} style={styles.tile}>
            <Text style={styles.tileLabel}>{label}</Text>
            <View style={styles.tileValueRow}>
                <MorphText value={value} style={[styles.tileValue, hot && { color: V4.red }]} />
                {!!unit && <Text style={styles.tileUnit}>{unit}</Text>}
            </View>
            <Text style={styles.tileSub}>{sub}</Text>
        </Card>
    );
}

export function GoalRaceProgressCard({ data, heatmap, aiHistory = [] }: Props) {
    const progress = Math.min(Math.max(data.completionRate ?? 0, 0), 100);
    const hasConsecutiveFailures = (data.currentStreak ?? 0) === 0 && progress > 0;
    const characterEmotion = getCharacterEmotion(progress, hasConsecutiveFailures);

    const todayStr  = new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const weekDates = useMemo(getWeekDates, []);
    const dayLabels = ['월', '화', '수', '목', '금', '토', '일'];
    const completedSectors = Math.min(Math.ceil((progress / 100) * 4), 4);

    const getWeekDayStatus = (dateStr: string): WeekDayStatus => {
        if (dateStr > todayStr) return 'future';
        const d = heatmap?.days.find(d => d.date === dateStr);
        if (dateStr === todayStr) return d && d.completionRate >= 100 ? 'completed' : 'today';
        if (!d || d.totalTaskCount === 0) return 'none';
        return d.completionRate >= 100 ? 'completed' : 'missed';
    };

    const raceTimeValue =
        data.status === 'COMPLETED' || (data.checkInRate ?? 0) >= 100
            ? '완주'
            : data.daysRemaining > 0
                ? `${data.daysRemaining}일`
                : (data.daysRemaining === 0 ? '오늘' : '종료');
    const raceTimeSub =
        data.status === 'COMPLETED' || (data.checkInRate ?? 0) >= 100
            ? '목표 달성'
            : data.daysRemaining > 0
                ? '결승까지'
                : (data.daysRemaining === 0 ? '오늘 마감' : '기간 종료');

    return (
        <View style={styles.root}>
            {/* 히어로 — 큰 숫자 하나와 차오르는 바 */}
            <Animated.View entering={rise(0)}>
                <Card padding={20}>
                    <View style={styles.heroHead}>
                        <Text style={styles.heroLabel}>레이스 진행률</Text>
                        <View style={styles.chip}>
                            <Text style={styles.chipText}>{fmtRange(data.startDate, data.targetDate)}</Text>
                        </View>
                    </View>
                    <View style={styles.heroPctRow}>
                        <MorphText value={Math.round(progress)} style={styles.heroPct} />
                        <Text style={styles.heroUnit}>%</Text>
                    </View>
                    <Progress percent={progress} height={10} delay={200} />
                    <View style={styles.sectors}>
                        {[0, 1, 2, 3].map((i) => (
                            <View key={i} style={[styles.sector, i < completedSectors && styles.sectorOn]}>
                                <Text style={[styles.sectorText, i < completedSectors && styles.sectorTextOn]}>구간 {i + 1}</Text>
                            </View>
                        ))}
                    </View>
                    <Text style={styles.heroFoot}>체크인 {data.totalFeedCount}회 · 구간 {completedSectors}/4</Text>
                </Card>
            </Animated.View>

            {/* 지표 */}
            <Animated.View entering={rise(1)} style={styles.tileRow}>
                <Tile label="연속" value={data.currentStreak ?? 0} unit="일" sub="클린 랩" hot />
                <Tile label="완료" value={data.totalFeedCount ?? 0} unit="회" sub="누적 체크인" />
            </Animated.View>
            <Animated.View entering={rise(2)} style={styles.tileRow}>
                <Tile label="남은 기간" value={raceTimeValue} sub={raceTimeSub} />
                <Tile label="구간" value={completedSectors} unit="/ 4" sub="코스 진행" />
            </Animated.View>

            {/* AI 감독관 — 홈의 코치 카드와 같은 톤 */}
            <Animated.View entering={rise(3)}>
                <Card tone="red" padding={18} style={styles.coach}>
                    <Aura height={160} strength={0.7} fade={null} />
                    <View style={styles.coachHead}>
                        <Ionicons name="sparkles" size={14} color={V4.red} />
                        <Text style={styles.coachLabel}>AI 감독관</Text>
                    </View>
                    <Text style={styles.coachText}>
                        {characterEmotion === 'overjoyed' && '최고예요. 이 기세 그대로 달려요.'}
                        {characterEmotion === 'happy'     && '좋은 흐름이에요. 이대로 이어 가요.'}
                        {characterEmotion === 'annoyed'   && '조금만 더 힘내요. 아직 괜찮아요.'}
                        {characterEmotion === 'angry'     && '여기서 멈추기엔 아까워요. 오늘 하나만 해 봐요.'}
                        {characterEmotion === 'sad'       && '쉬어 가도 괜찮아요. 다시 시작하면 돼요.'}
                        {characterEmotion === 'instruct'  && '코스를 확인하고 다음 할 일을 준비해요.'}
                    </Text>
                </Card>
            </Animated.View>

            <Animated.View entering={rise(4)}>
                <Card padding={14}>
                    <VerticalRaceTrack
                        heatmap={heatmap}
                        feedItems={data.feedItems ?? []}
                        aiHistory={aiHistory}
                        completionRate={progress}
                    />
                </Card>
            </Animated.View>

            {/* 이번 주 — 끝낸 날은 빨강, 오늘은 테두리, 놓친 날은 회색 x */}
            <Animated.View entering={rise(5)}>
                <Card>
                    <Text style={styles.weeklyTitle}>이번 주 랩 기록</Text>
                    <View style={styles.weekRow}>
                        {weekDates.map((dateStr, idx) => {
                            const status = getWeekDayStatus(dateStr);
                            return (
                                <View key={dateStr} style={styles.dayItem}>
                                    <View
                                        style={[
                                            styles.dayCircle,
                                            status === 'completed' && styles.dayDone,
                                            status === 'today' && styles.dayToday,
                                        ]}
                                    >
                                        {status === 'completed' ? (
                                            <Animated.View entering={ZoomIn.delay(200 + idx * 50).springify().damping(12)}>
                                                <Ionicons name="checkmark" size={16} color={V4.onRed} />
                                            </Animated.View>
                                        ) : status === 'missed' ? (
                                            <Ionicons name="close" size={14} color={V4.ink4} />
                                        ) : status === 'today' ? (
                                            <View style={styles.todayDot} />
                                        ) : null}
                                    </View>
                                    <Text style={[styles.dayLabel, status === 'today' && styles.dayLabelToday]}>
                                        {dayLabels[idx]}
                                    </Text>
                                </View>
                            );
                        })}
                    </View>
                </Card>
            </Animated.View>
        </View>
    );
}

const styles = StyleSheet.create({
    root: { gap: 12 },

    heroHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    heroLabel: { ...T.caption, color: V4.ink3 },
    chip: { backgroundColor: V4.surface, borderRadius: R4.full, paddingHorizontal: 10, paddingVertical: 4 },
    chipText: { ...T.caption, color: V4.ink2 },
    heroPctRow: { flexDirection: 'row', alignItems: 'flex-end', marginTop: 6, marginBottom: 12 },
    heroPct: { ...T.numLg, color: V4.ink },
    heroUnit: { ...T.h, color: V4.ink3, marginBottom: 6, marginLeft: 2 },
    sectors: { flexDirection: 'row', gap: 6, marginTop: 14 },
    sector: { flex: 1, alignItems: 'center', backgroundColor: V4.surface, borderRadius: R4.full, paddingVertical: 5 },
    sectorOn: { backgroundColor: V4.redSoft },
    sectorText: { ...T.caption, fontSize: 11, color: V4.ink3 },
    sectorTextOn: { color: V4.red },
    heroFoot: { ...T.small, color: V4.ink3, marginTop: 10 },

    tileRow: { flexDirection: 'row', gap: 10 },
    tile: { flex: 1, gap: 4 },
    tileLabel: { ...T.caption, color: V4.ink3 },
    tileValueRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 3 },
    tileValue: { ...T.num, color: V4.ink },
    tileUnit: { ...T.small, color: V4.ink3, marginBottom: 3 },
    tileSub: { ...T.caption, color: V4.ink4 },

    coach: { overflow: 'hidden' },
    coachHead: { flexDirection: 'row', alignItems: 'center', gap: 5 },
    coachLabel: { ...T.caption, color: V4.red },
    coachText: { ...T.body, color: V4.ink, marginTop: 8 },

    weeklyTitle: { ...T.bodyB, color: V4.ink, marginBottom: 14 },
    weekRow: { flexDirection: 'row', justifyContent: 'space-between' },
    dayItem: { alignItems: 'center', gap: 6 },
    dayCircle: {
        width: 36, height: 36, borderRadius: 18, backgroundColor: V4.surface,
        alignItems: 'center', justifyContent: 'center',
    },
    dayDone: { backgroundColor: V4.red },
    dayToday: { backgroundColor: V4.bg, borderWidth: 2, borderColor: V4.red },
    todayDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: V4.red },
    dayLabel: { ...T.caption, color: V4.ink3 },
    dayLabelToday: { color: V4.red },
});
