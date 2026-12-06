import React, { useMemo } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { useCheckInHistory } from '@hooks/checkin/useCheckInHistory';
import Screen from '@components/v4/Screen';
import Card from '@components/v4/Card';
import Press from '@components/v4/Press';
import Button from '@components/v4/Button';
import ErrorState from '@components/v4/state/ErrorState';
import { activeDates, streakRuns } from '@/utils/checkinSummary';
import type { CheckInFeedItem } from '@/types/goal';
import { T, V4 } from '@/constants/v4';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

const rise = (i: number) => FadeInDown.delay(40 + i * 70).springify().damping(18);
const HISTORY = '/checkin/CheckInHistoryScreen';

const VIEWS: { icon: IconName; label: string; color: string; tint: string; href: string }[] = [
    { icon: 'bar-chart', label: '통계', color: '#4D8DFF', tint: 'rgba(77,141,255,0.14)', href: `${HISTORY}?tab=stats` },
    { icon: 'grid', label: '히스토리맵', color: '#16A085', tint: 'rgba(22,160,133,0.14)', href: `${HISTORY}?tab=map` },
    { icon: 'git-commit', label: '타임라인', color: '#B05CE0', tint: 'rgba(176,92,224,0.14)', href: `${HISTORY}?tab=timeline` },
    { icon: 'film', label: '필름', color: '#8B6CFF', tint: 'rgba(139,108,255,0.14)', href: `${HISTORY}?tab=film` },
    { icon: 'calendar', label: '캘린더', color: '#3B9BE8', tint: 'rgba(59,155,232,0.14)', href: `${HISTORY}?tab=calendar` },
    { icon: 'document-text', label: '기록', color: V4.red, tint: 'rgba(245,38,74,0.12)', href: `${HISTORY}?tab=log` },
];

const label = (item: CheckInFeedItem) => {
    const [, m, d] = item.checkinDate.slice(0, 10).split('-').map(Number);
    return `${m}월 ${d}일${item.note ? ` · ${item.note}` : ''}`;
};

export default function RecordsHomeScreen() {
    const { items, loading, error, loadHistory } = useCheckInHistory();
    const list = items as CheckInFeedItem[];
    const days = useMemo(() => activeDates(list).length, [list]);
    const longest = useMemo(() => streakRuns(list)[0]?.days ?? 0, [list]);

    return (
        <Screen showBack title="어떻게 볼까요?" eyebrow="체크인 기록" refreshing={loading && list.length > 0} onRefresh={loadHistory}>
            <Animated.View entering={rise(0)}>
                <Card padding={12} style={styles.grid}>
                    {VIEWS.map((v) => (
                        <Press key={v.label} scale={0.9} onPress={() => router.push(v.href as any)} style={styles.item} accessibilityLabel={v.label}>
                            <View style={[styles.tile, { backgroundColor: v.tint }]}><Ionicons name={v.icon} size={22} color={v.color} /></View>
                            <Text style={styles.itemLabel} numberOfLines={1}>{v.label}</Text>
                        </Press>
                    ))}
                </Card>
            </Animated.View>

            {loading && list.length === 0 ? (
                <ActivityIndicator color={V4.red} style={styles.spinner} />
            ) : error && list.length === 0 ? (
                <ErrorState title="체크인 기록을 불러오지 못했어요" onRetry={loadHistory} />
            ) : (
                <>
                    <Animated.View entering={rise(1)} style={styles.stats}>
                        {[
                            { icon: 'radio-button-on' as IconName, color: V4.red, n: `${list.length}회`, l: '체크인' },
                            { icon: 'grid' as IconName, color: '#16A085', n: `${days}일`, l: '활동' },
                            { icon: 'flame' as IconName, color: V4.coral, n: `${longest}일`, l: '최장 연속' },
                        ].map((s) => (
                            <View key={s.l} style={styles.stat}>
                                <Ionicons name={s.icon} size={17} color={s.color} />
                                <Text style={styles.statNum}>{s.n}</Text>
                                <Text style={styles.statLabel}>{s.l}</Text>
                            </View>
                        ))}
                    </Animated.View>

                    {list.length > 0 && (
                        <Animated.View entering={rise(2)}>
                            <Button label="올해 리캡 보기" icon="film" variant="secondary" onPress={() => router.push('/recap' as any)} />
                        </Animated.View>
                    )}

                    <Animated.View entering={rise(3)}>
                        <Card>
                            <Text style={styles.title}>최근 기록</Text>
                            {list.length === 0 ? (
                                <Text style={styles.sub}>오늘의 체크인을 시작하면 기록이 쌓여요.</Text>
                            ) : list.slice(0, 3).map((it) => (
                                <View key={it.checkInId} style={styles.row}>
                                    <View style={styles.flex}>
                                        <Text style={styles.rowTitle} numberOfLines={1}>{it.actionTitle}</Text>
                                        <Text style={styles.sub} numberOfLines={1}>{label(it)}</Text>
                                    </View>
                                </View>
                            ))}
                        </Card>
                    </Animated.View>
                </>
            )}
        </Screen>
    );
}

const styles = StyleSheet.create({
    flex: { flex: 1 },
    spinner: { marginTop: 40 },
    grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 14 },
    item: { width: '33.33%', alignItems: 'center', gap: 5 },
    tile: { width: 48, height: 48, borderRadius: 16, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center' },
    itemLabel: { ...T.caption, color: V4.ink },
    stats: { flexDirection: 'row', gap: 8 },
    stat: { flex: 1, backgroundColor: V4.bg, borderRadius: 16, borderCurve: 'continuous', padding: 12, gap: 3 },
    statNum: { ...T.num, fontSize: 20, lineHeight: 25, color: V4.ink, fontVariant: ['tabular-nums'] },
    statLabel: { ...T.small, color: V4.ink2 },
    title: { ...T.h, color: V4.ink, marginBottom: 6 },
    row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 9, gap: 8 },
    rowTitle: { ...T.bodyB, color: V4.ink },
    sub: { ...T.small, color: V4.ink2, marginTop: 1 },
});
