import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { FilterType } from './CheckInFilter';
import CheckInHistoryItem from './CheckInHistoryItem';
import CheckInStatsTab, { GoalChips, YearHeatmap } from './CheckInStatsTab';
import CheckInTimeline, { CheckInDayRail } from './CheckInTimeline';
import CheckInCalendarView from './CheckInCalendarView';
import FilmCoverflow from './FilmCoverflow';
import { FilmGrid, FilmPolaroids, FilmStrip } from './FilmViews';
import { JourneyMap, StreakRuns } from './JourneyMap';
import { EmptyCard, goalOf } from './recordKit';
import Chip from '@components/v4/Chip';
import Press from '@components/v4/Press';
import Progress from '@components/v4/Progress';
import { dayRange, monthlyDays, streakRuns } from '@/utils/checkinSummary';
import { isDone } from '@/utils/checkinInsights';
import { useRecordGoals } from '@hooks/checkin/useRecordGoals';
import Screen from '@components/v4/Screen';
import Segment from '@components/v4/Segment';
import Card from '@components/v4/Card';
import ErrorState from '@components/v4/state/ErrorState';
import BottomNav from '@components/v4/BottomNav';
import type { CheckInFeedItem } from '@/types/goal';
import { R4, T, V4 } from '@/constants/v4';

interface CheckInHistoryFormProps {
    items: any[];
    loading: boolean;
    error?: string | null;
    loadHistory: () => void;
    filter: FilterType;
    setFilter: (filter: FilterType) => void;
    /** 캘린더 화면처럼 처음부터 다른 탭으로 열 때 */
    initialTab?: TabKey;
}

const TABS = [
    { key: 'stats', label: '통계' },
    { key: 'map', label: '맵' },
    { key: 'timeline', label: '타임라인' },
    { key: 'film', label: '필름' },
    { key: 'calendar', label: '캘린더' },
    { key: 'log', label: '기록' },
] as const;
type TabKey = (typeof TABS)[number]['key'];

const MAP_VIEWS = ['heatmap', 'journey', 'streak'] as const;
const FILM_VIEWS = ['cover', 'strip', 'polaroid', 'grid'] as const;
const TIMELINE_VIEWS = ['entry', 'day'] as const;

/** 기록 목록 칩 — 앞의 넷은 화면에서 거르고, 유형 둘은 기존 유형 필터를 그대로 쓴다 */
const LOG_FILTERS = [
    { key: 'ALL', label: '전체' },
    { key: 'DONE', label: '인증됨' },
    { key: 'PHOTO', label: '사진' },
    { key: 'NOTE', label: '메모' },
    { key: 'EXECUTION', label: '수행형' },
    { key: 'MEASUREMENT', label: '측정형' },
] as const;
type LogKey = (typeof LOG_FILTERS)[number]['key'];
const LOG_PAGE = 30;

function MapTab({ items }: { items: any[] }) {
    const year = new Date().getFullYear();
    const best = useMemo(() => streakRuns(items)[0], [items]);
    const months = useMemo(() => monthlyDays(items, year), [items, year]);
    const strip = useMemo(() => {
        const on = new Set(items.map((i) => i.checkinDate.slice(0, 10)));
        const today = new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
        return dayRange(`${year}-01-01`, today).map((d) => ({ d, on: on.has(d) }));
    }, [items, year]);
    const peak = Math.max(...months, 1);
    return (
        <View style={styles.map}>
            <YearHeatmap items={items} />
            <Card>
                <View style={styles.mapHead}>
                    <Text style={styles.mapTitle}>연속 끊김</Text>
                    <Text style={styles.mapValue}>최장 {best?.days ?? 0}일</Text>
                </View>
                <View style={styles.strip}>
                    {strip.map((s) => <View key={s.d} style={[styles.stripDay, s.on && styles.stripOn]} />)}
                </View>
                {!!best && (
                    <Text style={styles.mapSub}>
                        {Number(best.start.slice(5, 7))}월 {Number(best.start.slice(8, 10))}일부터 {best.days}일 동안 가장 길게 이어 갔어요
                    </Text>
                )}
            </Card>
            <Card>
                <Text style={styles.mapTitle}>달별 활동 일수</Text>
                {months.map((n, i) => (n > 0 ? (
                    <View key={i} style={styles.month}>
                        <View style={styles.mapHead}>
                            <Text style={styles.mapSub}>{i + 1}월</Text>
                            <Text style={styles.mapMonthValue}>{n}일</Text>
                        </View>
                        <Progress percent={(n / peak) * 100} height={6} delay={100 + i * 40} />
                    </View>
                ) : null))}
            </Card>
        </View>
    );
}

function LogTab({ items, filter, setFilter }: { items: CheckInFeedItem[]; filter: FilterType; setFilter: (f: FilterType) => void }) {
    const [local, setLocal] = useState<LogKey>('ALL');
    const [limit, setLimit] = useState(LOG_PAGE);
    const active: LogKey = filter !== 'ALL' ? filter : local;
    const list = useMemo(() => {
        const sorted = [...items].sort((a, b) =>
            `${b.checkinDate}${b.checkinTime ?? ''}`.localeCompare(`${a.checkinDate}${a.checkinTime ?? ''}`));
        if (local === 'DONE') return sorted.filter(isDone);
        if (local === 'PHOTO') return sorted.filter((i) => !!i.proofImageUrl);
        if (local === 'NOTE') return sorted.filter((i) => !!i.note?.trim());
        return sorted;
    }, [items, local]);

    const choose = (k: LogKey) => {
        setLimit(LOG_PAGE);
        if (k === 'EXECUTION' || k === 'MEASUREMENT') {
            setLocal('ALL');
            setFilter(k);
        } else {
            setLocal(k);
            setFilter('ALL');
        }
    };

    return (
        <View style={styles.log}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabs} contentContainerStyle={styles.tabRow}>
                {LOG_FILTERS.map((f) => (
                    <Chip key={f.key} label={f.label} active={active === f.key} onPress={() => choose(f.key)} />
                ))}
            </ScrollView>

            {list.length === 0 ? (
                <EmptyCard icon="receipt-outline" title="해당하는 기록이 없어요" sub="다른 칩을 골라 보세요" />
            ) : (
                <Card padding={0}>
                    {list.slice(0, limit).map((item, i) => (
                        <Animated.View
                            key={item.checkInId}
                            entering={i < 8 ? FadeInDown.delay(i * 50).springify().damping(18) : undefined}
                        >
                            <CheckInHistoryItem item={item} divider={i > 0} />
                        </Animated.View>
                    ))}
                </Card>
            )}
            {list.length > limit && (
                <Press scale={0.97} onPress={() => setLimit((n) => n + LOG_PAGE)} style={styles.more}>
                    <Text style={styles.moreText}>더 보기 · {list.length - limit}개</Text>
                </Press>
            )}
        </View>
    );
}

export default function CheckInHistoryView({
    items,
    loading,
    error,
    loadHistory,
    filter,
    setFilter,
    initialTab,
}: CheckInHistoryFormProps) {
    const params = useLocalSearchParams<{ tab?: string; view?: string }>();
    const isTab = (k?: string): k is TabKey => TABS.some((t) => t.key === k);
    const [tab, setTab] = useState<TabKey>(isTab(params.tab) ? params.tab : initialTab ?? 'stats');
    const [mapView, setMapView] = useState(Math.max(0, MAP_VIEWS.indexOf(params.view as any)));
    const [film, setFilm] = useState(Math.max(0, FILM_VIEWS.indexOf(params.view as any)));
    const [tlView, setTlView] = useState(Math.max(0, TIMELINE_VIEWS.indexOf(params.view as any)));
    const [goal, setGoal] = useState<string | null>(null);
    const { goals, reloadGoals } = useRecordGoals();

    useEffect(() => {
        if (isTab(params.tab)) setTab(params.tab);
        if (params.tab === 'map' && MAP_VIEWS.includes(params.view as any)) setMapView(MAP_VIEWS.indexOf(params.view as any));
        if (params.tab === 'film' && FILM_VIEWS.includes(params.view as any)) setFilm(FILM_VIEWS.indexOf(params.view as any));
        if (params.tab === 'timeline' && TIMELINE_VIEWS.includes(params.view as any)) setTlView(TIMELINE_VIEWS.indexOf(params.view as any));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [params.tab, params.view]);

    const scoped = useMemo(
        () => (goal ? (items as CheckInFeedItem[]).filter((i) => goalOf(i) === goal) : (items as CheckInFeedItem[])),
        [items, goal],
    );

    if (loading && items.length === 0) {
        return (
            <View style={styles.loading}>
                <ActivityIndicator color={V4.red} />
                <Text style={styles.loadingText}>레이스 기록 불러오는 중...</Text>
            </View>
        );
    }

    if (error && items.length === 0 && filter === 'ALL') {
        return (
            <View style={styles.screen}>
                <Screen showBack title="체크인 기록" refreshing={false} onRefresh={loadHistory}>
                    <ErrorState title="체크인 기록을 불러오지 못했어요" onRetry={loadHistory} retrying={loading} />
                </Screen>
                <BottomNav currentTab="dashboard" />
            </View>
        );
    }

    const showGoals = tab === 'stats' || tab === 'timeline' || tab === 'film';

    return (
        <View style={styles.screen}>
            <Screen
                showBack
                title="체크인 기록"
                refreshing={loading}
                onRefresh={() => { loadHistory(); reloadGoals(); }}
            >
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabs} contentContainerStyle={styles.tabRow}>
                    {TABS.map((t) => (
                        <Chip
                            key={t.key}
                            label={t.label}
                            active={tab === t.key}
                            onPress={() => {
                                // 유형 필터는 기록 탭 안에서만 쓴다 — 통계까지 조용히 걸러지면 안 된다
                                if (t.key !== 'log') setFilter('ALL');
                                setTab(t.key);
                            }}
                        />
                    ))}
                </ScrollView>

                {tab === 'map' && <Segment tabs={['히트맵', '여정 맵', '연속']} active={mapView} onChange={setMapView} />}
                {tab === 'film' && <Segment tabs={['커버', '스트립', '폴라로이드', '그리드']} active={film} onChange={setFilm} />}
                {tab === 'timeline' && <Segment tabs={['기록별', '날짜별']} active={tlView} onChange={setTlView} />}
                {showGoals && <GoalChips items={items} value={goal} onChange={setGoal} />}

                <Animated.View key={`${tab}-${tab === 'map' ? mapView : tab === 'film' ? film : tab === 'timeline' ? tlView : 0}`} entering={FadeIn.duration(220)}>
                    {tab === 'stats' ? (
                        <CheckInStatsTab items={scoped} goals={goals} goal={goal} />
                    ) : tab === 'timeline' ? (
                        tlView === 0 ? <CheckInTimeline items={scoped} /> : <CheckInDayRail items={scoped} />
                    ) : tab === 'map' ? (
                        mapView === 0 ? <MapTab items={items} />
                            : mapView === 1 ? <JourneyMap goals={goals} />
                                : <StreakRuns items={items} />
                    ) : tab === 'film' ? (
                        film === 0 ? <FilmCoverflow items={scoped} />
                            : film === 1 ? <FilmStrip items={scoped} />
                                : film === 2 ? <FilmPolaroids items={scoped} />
                                    : <FilmGrid items={scoped} />
                    ) : tab === 'calendar' ? (
                        <CheckInCalendarView items={items} />
                    ) : items.length === 0 && filter === 'ALL' ? (
                        <EmptyCard icon="receipt-outline" title="아직 체크인 기록이 없어요" sub="오늘의 체크인을 시작하면 기록이 쌓여요" />
                    ) : (
                        <LogTab items={items} filter={filter} setFilter={setFilter} />
                    )}
                </Animated.View>
            </Screen>
            <BottomNav currentTab="dashboard" />
        </View>
    );
}

const styles = StyleSheet.create({
    screen: { flex: 1, backgroundColor: V4.page },
    loading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, backgroundColor: V4.bg },
    loadingText: { ...T.small, color: V4.ink3 },
    tabs: { marginHorizontal: -20, flexGrow: 0 },
    tabRow: { paddingHorizontal: 20, gap: 6 },
    map: { gap: 14 },
    mapHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    mapTitle: { ...T.h, color: V4.ink },
    mapValue: { ...T.bodyB, color: V4.ink },
    mapSub: { ...T.small, color: V4.ink2 },
    mapMonthValue: { ...T.bodyB, fontSize: 12, color: V4.ink },
    strip: { flexDirection: 'row', height: 18, borderRadius: 5, overflow: 'hidden', backgroundColor: V4.surface2, marginVertical: 10 },
    stripDay: { flex: 1 },
    stripOn: { backgroundColor: V4.red },
    month: { gap: 5, marginTop: 10 },
    log: { gap: 14 },
    more: {
        alignItems: 'center', justifyContent: 'center', minHeight: 46,
        borderRadius: R4.full, backgroundColor: V4.bg,
    },
    moreText: { ...T.small, color: V4.ink2 },
});
