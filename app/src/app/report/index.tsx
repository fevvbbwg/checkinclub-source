import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, ActionSheetIOS, Alert, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, {
    FadeInDown,
    LinearTransition,
    useAnimatedStyle,
    useSharedValue,
    withDelay,
    withRepeat,
    withSpring,
    withTiming,
} from 'react-native-reanimated';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useReports } from '@hooks/report/useReports';
import { ReportSummary } from '@/types/report';
import Screen from '@components/v4/Screen';
import Card from '@components/v4/Card';
import Chip from '@components/v4/Chip';
import Button from '@components/v4/Button';
import Aura from '@components/v4/Aura';
import IconButton from '@components/v4/IconButton';
import Supervisor from '@components/supervisor/Supervisor';
import { useSupervisor } from '@/context/SupervisorContext';
import { Ease, R4, Spring, T, V4 } from '@/constants/v4';

const rise = (i: number) => FadeInDown.delay(60 + Math.min(i, 8) * 60).springify().damping(18).stiffness(170);

type Filter = 'ALL' | 'WEEKLY' | 'RACE' | 'CALENDAR' | 'PINNED';

const FILTERS: { key: Filter; label: string }[] = [
    { key: 'ALL', label: '전체' },
    { key: 'WEEKLY', label: '주간' },
    { key: 'RACE', label: '완주' },
    { key: 'CALENDAR', label: '캘린더' },
    { key: 'PINNED', label: '고정' },
];

function fmt(s: string) {
    return s.slice(5, 10).replace('-', '.');
}

function monthKey(s: string) {
    return `${s.slice(0, 4)}년 ${Number(s.slice(5, 7))}월`;
}

function todayKst() {
    return new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

/** 막대가 바닥에서 자라 오른다 */
function TrendFill({ rate, index, on }: { rate: number; index: number; on: boolean }) {
    const g = useSharedValue(0);
    useEffect(() => {
        g.value = withDelay(250 + index * 80, withSpring(1, Spring.bouncy));
    }, [g, index]);
    const anim = useAnimatedStyle(() => ({ height: `${Math.max(4, Math.min(rate, 100)) * g.value}%` }));
    return <Animated.View style={[styles.trendFill, on && { backgroundColor: V4.red }, anim]} />;
}

/** 안 읽은 리포트 — 빨간 점이 숨 쉬듯 번진다 */
function UnreadDot() {
    const s = useSharedValue(0);
    useEffect(() => {
        s.value = withRepeat(withTiming(1, { duration: 1400, easing: Ease.out }), -1);
    }, [s]);
    const halo = useAnimatedStyle(() => ({ opacity: 0.5 * (1 - s.value), transform: [{ scale: 1 + s.value * 1.8 }] }));
    return (
        <View style={styles.unread}>
            <Animated.View style={[styles.unreadHalo, halo]} />
            <View style={styles.unreadCore} />
        </View>
    );
}

/** 주간 리포트들의 달성률 — 오래된 것부터 왼쪽에. 지금 진행 중인 주만 빨강 */
function Trend({ reports }: { reports: ReportSummary[] }) {
    const weeks = reports
        .filter((r) => r.type === 'WEEKLY')
        .slice(0, 8)
        .reverse();
    if (weeks.length < 2) return null;

    const last = weeks[weeks.length - 1];
    const prev = weeks[weeks.length - 2];
    const delta = last.completionRate - prev.completionRate;

    return (
        <Card padding={18}>
            <View style={styles.trendHead}>
                <View style={styles.trendTitle}>
                    <Ionicons name="analytics" size={16} color={V4.red} />
                    <Text style={styles.trendLabel}>주간 달성률 흐름</Text>
                </View>
                <Text style={[styles.trendDelta, delta > 0 && { color: V4.red }]}>
                    {delta > 0 ? '▲' : delta < 0 ? '▼' : '–'} {Math.abs(delta)}%p
                </Text>
            </View>
            <View style={styles.trendBars}>
                {weeks.map((w, i) => {
                    const on = i === weeks.length - 1;
                    return (
                        <View key={w.reportId} style={styles.trendCol}>
                            <View style={styles.trendTrack}>
                                <TrendFill rate={w.completionRate} index={i} on={on} />
                            </View>
                            <Text style={[styles.trendX, on && { color: V4.ink }]}>{fmt(w.periodStart)}</Text>
                        </View>
                    );
                })}
            </View>
        </Card>
    );
}

function ReportCard({
    report,
    index,
    onMore,
}: {
    report: ReportSummary;
    index: number;
    onMore: (r: ReportSummary) => void;
}) {
    const race = report.type === 'RACE';
    const plan = report.type === 'CALENDAR';
    const live = !race && report.periodEnd >= todayKst();

    return (
        <Animated.View entering={rise(index)} layout={LinearTransition.springify().damping(18)}>
            <Card onPress={() => router.push({ pathname: '/report/[reportId]', params: { reportId: String(report.reportId) } })}>
                <View style={styles.cardHead}>
                    <View style={[styles.disc, race || plan ? styles.discRed : styles.discInk]}>
                        <Ionicons name={race ? 'trophy' : plan ? 'calendar' : 'sparkles'} size={20} color={race || plan ? V4.red : V4.onRed} />
                    </View>
                    <View style={styles.flex}>
                        <View style={styles.metaRow}>
                            <Text style={styles.meta}>
                                {race ? '완주 리포트' : plan ? '캘린더 플랜' : '주간 리포트'} · {fmt(report.periodStart)} – {fmt(report.periodEnd)}
                            </Text>
                        </View>
                        <View style={styles.titleRow}>
                            {report.pinned && <Ionicons name="pin" size={13} color={V4.red} />}
                            <Text style={[styles.cardTitle, styles.flex]} numberOfLines={1}>{report.title}</Text>
                        </View>
                    </View>
                    <View style={styles.rateBox}>
                        <Text style={styles.rate}>{report.completionRate}</Text>
                        <Text style={styles.rateUnit}>{plan ? '% 바쁨' : '%'}</Text>
                    </View>
                    <IconButton icon="ellipsis-horizontal" size={32} color={V4.ink3} onPress={() => onMore(report)} />
                </View>

                {(!!report.personaName || live) && (
                    <View style={styles.chipRow}>
                        {!!report.personaName && (
                            <View style={styles.persona}>
                                <Ionicons name="finger-print" size={13} color={V4.red} />
                                <Text style={styles.personaText}>{report.personaName}</Text>
                            </View>
                        )}
                        {live && (
                            <View style={styles.liveChip}>
                                <View style={styles.liveDot} />
                                <Text style={styles.liveText}>진행 중</Text>
                            </View>
                        )}
                    </View>
                )}
                {!!report.headline && (
                    <View style={styles.headlineRow}>
                        <Ionicons name="chatbubble-ellipses-outline" size={15} color={V4.ink3} />
                        <Text style={styles.headline} numberOfLines={2}>{report.headline}</Text>
                    </View>
                )}
                {!report.read && <UnreadDot />}
            </Card>
        </Animated.View>
    );
}

export default function ReportArchiveScreen() {
    const { reports, loading, generating, reload, generateWeekly, generateCalendar, togglePin, remove } = useReports();
    const { supervisor } = useSupervisor();
    const [filter, setFilter] = useState<Filter>('ALL');

    const unread = reports.filter((r) => !r.read).length;
    const counts: Record<Filter, number> = {
        ALL: reports.length,
        WEEKLY: reports.filter((r) => r.type === 'WEEKLY').length,
        RACE: reports.filter((r) => r.type === 'RACE').length,
        CALENDAR: reports.filter((r) => r.type === 'CALENDAR').length,
        PINNED: reports.filter((r) => r.pinned).length,
    };

    // 고정한 리포트는 '전체'에서 맨 위에 따로 모은다. 나머지는 달별로
    const { pinned, groups } = useMemo(() => {
        const shown = reports.filter((r) =>
            filter === 'ALL' ? true : filter === 'PINNED' ? r.pinned : r.type === filter
        );
        const top = filter === 'ALL' ? shown.filter((r) => r.pinned) : [];
        const rest = filter === 'ALL' ? shown.filter((r) => !r.pinned) : shown;
        const map = new Map<string, ReportSummary[]>();
        rest.forEach((r) => {
            const k = monthKey(r.periodEnd);
            map.set(k, [...(map.get(k) ?? []), r]);
        });
        return { pinned: top, groups: Array.from(map.entries()) };
    }, [reports, filter]);

    const onGenerate = async () => {
        const detail = await generateWeekly();
        if (detail) {
            router.push({ pathname: '/report/[reportId]', params: { reportId: String(detail.summary.reportId) } });
        } else {
            Alert.alert('리포트를 만들지 못했어요', '잠시 후 다시 시도해 주세요.');
        }
    };

    const onGenerateCalendar = async () => {
        const result = await generateCalendar();
        if (typeof result === 'string') {
            Alert.alert('캘린더 플랜을 만들지 못했어요', result);
            return;
        }
        router.push({ pathname: '/report/[reportId]', params: { reportId: String(result.summary.reportId) } });
    };

    const onMore = (r: ReportSummary) => {
        const pinLabel = r.pinned ? '고정 해제' : '맨 위에 고정';
        const confirmDelete = () =>
            Alert.alert('리포트를 삭제할까요?', '삭제한 리포트는 되돌릴 수 없어요.', [
                { text: '취소', style: 'cancel' },
                { text: '삭제', style: 'destructive', onPress: () => remove(r.reportId) },
            ]);

        if (Platform.OS === 'ios') {
            ActionSheetIOS.showActionSheetWithOptions(
                { options: [pinLabel, '삭제', '취소'], destructiveButtonIndex: 1, cancelButtonIndex: 2, title: r.title },
                (i) => {
                    if (i === 0) togglePin(r.reportId);
                    if (i === 1) confirmDelete();
                }
            );
        } else {
            Alert.alert(r.title, undefined, [
                { text: pinLabel, onPress: () => togglePin(r.reportId) },
                { text: '삭제', style: 'destructive', onPress: confirmDelete },
                { text: '취소', style: 'cancel' },
            ]);
        }
    };

    let index = 0;

    return (
        <Screen
            showBack
            aura
            title="퍼스널 리포트"
            subtitle={reports.length > 0 ? `${reports.length}개 보관 중${unread > 0 ? ` · 새 리포트 ${unread}개` : ''}` : 'AI 감독관의 분석 노트'}
            refreshing={loading && reports.length > 0}
            onRefresh={reload}
        >
            <Animated.View entering={rise(0)}>
                <Card tone="red" padding={20} style={styles.hero}>
                    <Aura height={200} strength={0.7} fade={null} />
                    <View style={styles.heroTop}>
                        <View style={styles.flex}>
                            <View style={styles.heroHead}>
                                <Ionicons name="sparkles" size={14} color={V4.red} />
                                <Text style={styles.heroEyebrow}>AI 감독관 {supervisor.name}</Text>
                            </View>
                            <Text style={styles.heroTitle}>이번 주의 나를{'\n'}분석해 드릴게요</Text>
                        </View>
                        {/* 리포트를 쓰는 동안엔 감독관이 들뜬다 */}
                        <Supervisor config={supervisor} size={92} mood={generating ? 'cheer' : 'idle'} glow={generating ? 1 : 0.5} />
                    </View>
                    <Text style={styles.heroSub}>
                        월요일부터 오늘까지의 체크인으로 유형 · 강점 · 약점 · 처방을 정리해요. 매주 월요일 아침엔 지난주 리포트가 자동으로 도착해요.
                    </Text>
                    <Button
                        label={generating ? 'AI가 리포트를 쓰는 중...' : '이번 주 리포트 받기'}
                        icon={generating ? undefined : 'document-text-outline'}
                        loading={generating}
                        onPress={onGenerate}
                        style={styles.heroBtn}
                    />
                    <Button
                        label="캘린더 보고 이번 주 플랜 받기"
                        icon="calendar-outline"
                        variant="secondary"
                        disabled={generating}
                        onPress={onGenerateCalendar}
                        style={styles.heroBtnNext}
                    />
                </Card>
            </Animated.View>

            <Animated.View entering={rise(1)}>
                <Trend reports={reports} />
            </Animated.View>

            <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.filterRow}
                style={styles.filterScroll}
            >
                {FILTERS.map((f) => (
                    <Chip key={f.key} label={f.label} count={counts[f.key]} active={filter === f.key} onPress={() => setFilter(f.key)} />
                ))}
            </ScrollView>

            {loading && reports.length === 0 ? (
                <View style={styles.center}><ActivityIndicator color={V4.red} /></View>
            ) : pinned.length === 0 && groups.length === 0 ? (
                <Card style={styles.empty}>
                    <Ionicons name="document-text-outline" size={30} color={V4.ink4} />
                    <Text style={styles.emptyTitle}>
                        {filter === 'PINNED' ? '고정한 리포트가 없어요' : '아직 받은 리포트가 없어요'}
                    </Text>
                    <Text style={styles.emptySub}>
                        {filter === 'PINNED'
                            ? '다시 보고 싶은 리포트를 ··· 에서 고정해 보세요'
                            : '레이스가 끝나면 완주 리포트가, 매주 월요일엔 주간 리포트가 쌓여요'}
                    </Text>
                </Card>
            ) : (
                <>
                    {pinned.length > 0 && (
                        <>
                            <Text style={styles.section}>고정한 리포트</Text>
                            {pinned.map((r) => <ReportCard key={r.reportId} report={r} index={index++} onMore={onMore} />)}
                        </>
                    )}
                    {groups.map(([month, list]) => (
                        <React.Fragment key={month}>
                            <Text style={styles.section}>{month}</Text>
                            {list.map((r) => <ReportCard key={r.reportId} report={r} index={index++} onMore={onMore} />)}
                        </React.Fragment>
                    ))}
                </>
            )}
        </Screen>
    );
}

const styles = StyleSheet.create({
    flex: { flex: 1 },
    center: { alignItems: 'center', justifyContent: 'center', paddingVertical: 60 },

    hero: { overflow: 'hidden' },
    heroTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    heroHead: { flexDirection: 'row', alignItems: 'center', gap: 5 },
    heroEyebrow: { ...T.caption, color: V4.red },
    heroTitle: { ...T.title, fontSize: 24, lineHeight: 31, color: V4.ink, marginTop: 10 },
    heroSub: { ...T.small, color: V4.ink2, marginTop: 8 },
    heroBtn: { marginTop: 18 },
    heroBtnNext: { marginTop: 10 },

    trendHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    trendTitle: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    trendLabel: { ...T.bodyB, color: V4.ink },
    trendDelta: { ...T.bodyB, fontSize: 14, color: V4.ink3 },
    trendBars: { flexDirection: 'row', gap: 8, marginTop: 16, height: 120 },
    trendCol: { flex: 1, alignItems: 'center', gap: 6 },
    trendTrack: {
        flex: 1, width: '100%', maxWidth: 22, borderRadius: R4.sm,
        backgroundColor: V4.surface, justifyContent: 'flex-end', overflow: 'hidden',
    },
    trendFill: { width: '100%', borderRadius: R4.sm, backgroundColor: V4.ink4 },
    trendX: { ...T.caption, fontSize: 10, color: V4.ink3 },

    filterScroll: { marginHorizontal: -20 },
    filterRow: { paddingHorizontal: 20, gap: 8 },

    section: { ...T.title, fontSize: 21, lineHeight: 27, color: V4.ink, marginTop: 10 },

    cardHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    disc: {
        width: 46, height: 46, borderRadius: 23, backgroundColor: V4.surface,
        alignItems: 'center', justifyContent: 'center',
    },
    discRed: { backgroundColor: V4.redSoft },
    discInk: { backgroundColor: V4.ink },
    metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    meta: { ...T.caption, fontSize: 12, color: V4.ink3 },
    titleRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
    cardTitle: { ...T.h, fontSize: 17, color: V4.ink },
    rateBox: { flexDirection: 'row', alignItems: 'baseline' },
    rate: { ...T.num, fontSize: 28, lineHeight: 32, color: V4.ink },
    rateUnit: { ...T.small, color: V4.ink3, marginLeft: 1 },

    chipRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 14 },
    liveChip: {
        flexDirection: 'row', alignItems: 'center', gap: 5,
        backgroundColor: V4.surface, borderRadius: R4.full, paddingHorizontal: 10, paddingVertical: 5,
    },
    liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: V4.ok },
    liveText: { ...T.caption, fontSize: 12, color: V4.ink2 },
    persona: {
        flexDirection: 'row', alignItems: 'center', gap: 4,
        backgroundColor: V4.redSoft, borderRadius: R4.full, paddingHorizontal: 11, paddingVertical: 5,
    },
    personaText: { ...T.bodyB, fontSize: 14, color: V4.red },
    headlineRow: { flexDirection: 'row', gap: 6, alignItems: 'flex-start', marginTop: 10 },
    headline: { ...T.body, fontSize: 15, color: V4.ink2, flex: 1 },
    unread: { position: 'absolute', top: 12, left: 12, width: 10, height: 10 },
    unreadHalo: { ...StyleSheet.absoluteFill, borderRadius: 5, backgroundColor: V4.red },
    unreadCore: { ...StyleSheet.absoluteFill, borderRadius: 5, backgroundColor: V4.red },

    empty: { alignItems: 'center', gap: 8, paddingVertical: 36 },
    emptyTitle: { ...T.bodyB, color: V4.ink, marginTop: 4 },
    emptySub: { ...T.small, color: V4.ink3, textAlign: 'center' },
});
