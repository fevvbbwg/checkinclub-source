import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Image, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import Animated, {
    Easing,
    FadeIn,
    useAnimatedStyle,
    useReducedMotion,
    useSharedValue,
    withTiming,
} from 'react-native-reanimated';
import { Canvas, LinearGradient, Rect, vec } from '@shopify/react-native-skia';
import reportService from '@services/reportService';
import checkInService from '@services/checkinService';
import { resolveImageUrl } from '@utils/image';
import Screen from '@components/v4/Screen';
import Card from '@components/v4/Card';
import Chip from '@components/v4/Chip';
import Button from '@components/v4/Button';
import IconButton from '@components/v4/IconButton';
import Press from '@components/v4/Press';
import Supervisor from '@components/supervisor/Supervisor';
import { useSupervisor } from '@/context/SupervisorContext';
import BookOpenOverlay, { BookRect } from '@components/ui/report/BookOpenOverlay';
import type { ReportSummary, ReportType } from '@/types/report';
import { R4, T, V4 } from '@/constants/v4';

const SPINE = 36;
const GAP = 3;
const COVER = 136;
const STEP = SPINE + GAP;
const LABEL: Record<ReportType, string> = { WEEKLY: '주간', RACE: '완주', CALENDAR: '캘린더' };
const FILTERS: { key: ReportType | 'ALL'; label: string }[] = [
    { key: 'ALL', label: '전체' },
    { key: 'WEEKLY', label: '주간' },
    { key: 'RACE', label: '완주' },
    { key: 'CALENDAR', label: '캘린더' },
];
const WEEK_COLORS = ['#2A2A58', '#D8455F', '#6B4A80', '#16A085'];
const RACE_COLORS = ['#8A8A93', '#E8A317', '#B9B9C6'];
const LIGHT = new Set(['#E8A317', '#B9B9C6']);
const OPEN = { duration: 620, easing: Easing.bezier(0.16, 1, 0.3, 1) };

const colorOf = (r: ReportSummary) => (
    r.type === 'CALENDAR' ? '#2F6FD6'
        : r.type === 'RACE' ? RACE_COLORS[r.reportId % RACE_COLORS.length]
            : WEEK_COLORS[r.reportId % WEEK_COLORS.length]
);
const heightOf = (r: ReportSummary) => 186 + (r.reportId * 13) % 40;
const period = (r: ReportSummary) => `${r.periodStart.slice(5).replace('-', '.')} – ${r.periodEnd.slice(5).replace('-', '.')}`;

function Book({ report, photo, on, hidden, onPress, registerOpen, onOpen }: {
    report: ReportSummary;
    photo?: string;
    on: boolean;
    hidden: boolean;
    onPress: () => void;
    registerOpen?: React.RefObject<(() => void) | null>;
    onOpen: (rect: BookRect) => void;
}) {
    const coverRef = useRef<React.ComponentRef<typeof View>>(null);
    const measure = () => coverRef.current?.measureInWindow((x, y, w, h) => onOpen({ x, y, width: w, height: h }));
    if (registerOpen) registerOpen.current = measure;
    const reduced = useReducedMotion();
    const open = useSharedValue(on ? 1 : 0);
    useEffect(() => {
        open.value = reduced ? (on ? 1 : 0) : withTiming(on ? 1 : 0, OPEN);
    }, [on, open, reduced]);

    const height = heightOf(report);
    const color = colorOf(report);
    const ink = LIGHT.has(color) ? '#14141A' : '#FFFFFF';
    const rate = `${report.completionRate}%`;
    const slot = useAnimatedStyle(() => ({ width: open.value * COVER }));
    const cover = useAnimatedStyle(() => ({
        opacity: Math.min(1, open.value * 3),
        transform: [{ perspective: 900 }, { rotateY: `${(1 - open.value) * -96}deg` }],
    }));
    const spine = useAnimatedStyle(() => ({
        transform: [{ perspective: 700 }, { rotateY: `${open.value * -48}deg` }],
    }));

    return (
        <View style={styles.book}>
            <Press scale={1} haptic="select" onPress={onPress} accessibilityLabel={`${report.title} 리포트`} accessibilityState={{ selected: on }}>
                <Animated.View style={[styles.spine, { height, backgroundColor: color }, spine]}>
                    <Text style={[styles.spineRate, { color: ink }]}>{rate}</Text>
                    <View style={styles.spineTitleBox}>
                        <Text numberOfLines={1} style={[styles.spineTitle, { color: ink, width: height - 44 }]}>{report.title}</Text>
                    </View>
                </Animated.View>
            </Press>
            <Animated.View style={[styles.slot, slot]}>
                <Animated.View style={[styles.cover, { height, backgroundColor: color }, hidden && styles.hidden, cover]}>
                    <Press
                        scale={1}
                        haptic="medium"
                        onPress={measure}
                        style={styles.coverPress}
                        accessibilityRole="button"
                        accessibilityLabel={`${report.title} 리포트 펼치기`}
                    >
                    <View ref={coverRef} collapsable={false} style={styles.coverInner}>
                    {!!photo && <Image source={{ uri: photo }} style={StyleSheet.absoluteFill} resizeMode="cover" accessibilityIgnoresInvertColors />}
                    <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
                        <Rect x={0} y={0} width={COVER - 4} height={height}>
                            <LinearGradient start={vec(0, 0)} end={vec(0, height)} colors={[`${color}D0`, `${color}00`, 'rgba(15,12,30,0.82)']} positions={[0, 0.42, 1]} />
                        </Rect>
                    </Canvas>
                    <Text style={styles.coverLabel}>{LABEL[report.type]} 리포트</Text>
                    <Text style={styles.coverTitle} numberOfLines={2}>{report.title}</Text>
                    <View style={styles.flex} />
                    <Text style={styles.coverRate}>{rate}</Text>
                    <Text style={styles.coverPeriod}>{period(report)}</Text>
                    </View>
                    </Press>
                </Animated.View>
            </Animated.View>
        </View>
    );
}

export default function ReportShelfScreen() {
    const { width } = useWindowDimensions();
    const { supervisor } = useSupervisor();
    const [reports, setReports] = useState<ReportSummary[] | null>(null);
    const [photos, setPhotos] = useState<{ date: string; url: string }[]>([]);
    const [failed, setFailed] = useState(false);
    const [filter, setFilter] = useState<ReportType | 'ALL'>('ALL');
    const [picked, setPicked] = useState(0);
    const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
    const coverPress = useRef<(() => void) | null>(null);
    const reduced = useReducedMotion();
    const [opening, setOpening] = useState<{ report: ReportSummary; rect: BookRect; photo?: string; closing: boolean } | null>(null);
    const leftForReport = useRef(false);

    const load = useCallback(async () => {
        setFailed(false);
        try {
            const [list, history] = await Promise.all([
                reportService.getMyReports(),
                checkInService.getCheckInHistory().catch(() => []),
            ]);
            setReports(list);
            setPhotos(history.flatMap((c) => {
                const url = resolveImageUrl(c.proofImageUrl);
                return url ? [{ date: c.checkinDate.slice(0, 10), url }] : [];
            }));
        } catch {
            setFailed(true);
        }
    }, []);

    // 책이 닫히는 동안 목록을 다시 그리면 모션이 끊기므로, 새로고침은 다 닫힌 뒤에 한다
    useFocusEffect(useCallback(() => {
        if (leftForReport.current) {
            leftForReport.current = false;
            setOpening((o) => (o ? { ...o, closing: true } : o));
            return;
        }
        load();
    }, [load]));

    const goToReport = useCallback((reportId: number) => {
        router.push({ pathname: '/report/[reportId]', params: { reportId: String(reportId), from: 'book' } });
    }, []);

    const openBook = (report: ReportSummary, rect: BookRect, photo?: string) => {
        if (reduced) {
            router.push({ pathname: '/report/[reportId]', params: { reportId: String(report.reportId) } });
            return;
        }
        reportService.getReport(report.reportId).catch(() => {});
        setOpening({ report, rect, photo, closing: false });
    };

    const openingId = opening?.report.reportId;
    const onOpened = useCallback(() => {
        if (openingId == null) return;
        leftForReport.current = true;
        goToReport(openingId);
    }, [openingId, goToReport]);

    const onClosed = useCallback(() => {
        setOpening(null);
        load();
    }, [load]);

    const shown = useMemo(
        () => (reports ?? []).filter((r) => filter === 'ALL' || r.type === filter),
        [reports, filter],
    );
    const current = shown[Math.min(picked, shown.length - 1)];
    const inset = Math.max(0, width / 2 - (SPINE + COVER / 2));

    const pick = (i: number) => {
        setPicked(i);
        scroll.current?.scrollTo({ x: i * STEP, animated: true });
    };

    const coverOf = (r: ReportSummary) => photos.find((p) => p.date >= r.periodStart && p.date <= r.periodEnd)?.url;

    return (
        <View style={styles.flex}>
        <Screen
            showBack
            title="AI 리포트 책장"
            subtitle={reports ? `내 리포트 ${reports.length}권 · 그 기간의 체크인 사진이 표지가 돼요` : undefined}
            right={<IconButton icon="list" onPress={() => router.push('/report' as any)} />}
        >
            {failed ? (
                <Card padding={20} style={styles.stateCard}>
                    <Text style={styles.text}>책장을 불러오지 못했어요. 연결을 확인하고 다시 시도해 주세요.</Text>
                    <Button label="다시 시도" onPress={load} />
                </Card>
            ) : !reports ? (
                <ActivityIndicator color={V4.red} style={styles.spinner} />
            ) : reports.length === 0 ? (
                <Card padding={20} style={styles.emptyCard}>
                    <Supervisor config={supervisor} size={64} mood="idle" />
                    <Text style={styles.text}>아직 꽂힌 리포트가 없어요. 첫 리포트를 받으면 책장에 꽂아 둘게요.</Text>
                    <Button label="리포트 받으러 가기" onPress={() => router.push('/report' as any)} />
                </Card>
            ) : (
                <>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.chips}>
                        {FILTERS.map((f) => (
                            <Chip
                                key={f.key}
                                label={f.label}
                                active={filter === f.key}
                                onPress={() => {
                                    setFilter(f.key);
                                    setPicked(0);
                                    scroll.current?.scrollTo({ x: 0, animated: false });
                                }}
                            />
                        ))}
                    </ScrollView>

                    {current ? (
                        <>
                            <View style={styles.bleed}>
                                <ScrollView
                                    ref={scroll}
                                    horizontal
                                    showsHorizontalScrollIndicator={false}
                                    decelerationRate="fast"
                                    snapToInterval={STEP}
                                    contentContainerStyle={[styles.row, { paddingHorizontal: inset }]}
                                    onMomentumScrollEnd={(e) => {
                                        const i = Math.round(e.nativeEvent.contentOffset.x / STEP);
                                        setPicked(Math.max(0, Math.min(i, shown.length - 1)));
                                    }}
                                >
                                    {shown.map((r, i) => (
                                        <Book
                                            key={r.reportId}
                                            report={r}
                                            photo={coverOf(r)}
                                            on={r.reportId === current.reportId}
                                            hidden={opening?.report.reportId === r.reportId}
                                            onPress={() => pick(i)}
                                            registerOpen={r.reportId === current.reportId ? coverPress : undefined}
                                            onOpen={(rect) => openBook(r, rect, coverOf(r))}
                                        />
                                    ))}
                                </ScrollView>
                                <View style={styles.board} />
                            </View>

                            <Animated.View key={current.reportId} entering={FadeIn.duration(220)} style={styles.detail}>
                                <View style={styles.pill}><Text style={styles.pillText}>{LABEL[current.type]} · {period(current)}</Text></View>
                                <Text style={styles.title}>{current.title}</Text>
                                {!!current.headline && <Text style={styles.headline}>“{current.headline}”</Text>}
                                <View style={styles.stats}>
                                    <View style={styles.stat}>
                                        <Text style={styles.statNum}>{current.completionRate}%</Text>
                                        <Text style={styles.statLabel}>{current.type === 'CALENDAR' ? '바쁨' : '달성률'}</Text>
                                    </View>
                                    {!!current.personaName && (
                                        <View style={[styles.stat, styles.statWide]}>
                                            <Text style={styles.statText} numberOfLines={2}>{current.personaName}</Text>
                                            <Text style={styles.statLabel}>핵심</Text>
                                        </View>
                                    )}
                                </View>
                                <Button
                                    label="리포트 펼치기"
                                    onPress={() => coverPress.current?.()}
                                />
                            </Animated.View>
                        </>
                    ) : (
                        <Card padding={20}><Text style={styles.text}>이 종류의 리포트는 아직 없어요.</Text></Card>
                    )}
                </>
            )}
        </Screen>
        {!!opening && (
            <BookOpenOverlay
                report={opening.report}
                color={colorOf(opening.report)}
                label={LABEL[opening.report.type]}
                period={period(opening.report)}
                photo={opening.photo}
                from={opening.rect}
                closing={opening.closing}
                onOpened={onOpened}
                onClosed={onClosed}
            />
        )}
        </View>
    );
}

const styles = StyleSheet.create({
    flex: { flex: 1 },
    spinner: { marginTop: 80 },
    stateCard: { gap: 14 },
    emptyCard: { gap: 14, alignItems: 'center' },
    text: { ...T.body, color: V4.ink2 },
    bleed: { marginHorizontal: -20 },
    chips: { paddingHorizontal: 20, gap: 8 },
    row: { alignItems: 'flex-end', gap: GAP, height: 236 },
    book: { flexDirection: 'row', alignItems: 'flex-end' },
    spine: {
        width: SPINE, borderTopLeftRadius: 4, borderTopRightRadius: 4, alignItems: 'center', paddingTop: 8,
        transformOrigin: 'right bottom',
    },
    spineRate: { fontFamily: T.caption.fontFamily, fontSize: 10, lineHeight: 13, fontVariant: ['tabular-nums'] },
    spineTitleBox: { flex: 1, alignItems: 'center', justifyContent: 'center' },
    spineTitle: { ...T.caption, fontSize: 12, textAlign: 'center', transform: [{ rotate: '90deg' }] },
    slot: { overflow: 'visible' },
    cover: {
        position: 'absolute', left: 1, bottom: 0, width: COVER - 4, overflow: 'hidden',
        borderTopRightRadius: 8, transformOrigin: 'left bottom',
    },
    hidden: { opacity: 0 },
    coverPress: { flex: 1 },
    coverInner: { flex: 1, padding: 11 },
    coverLabel: { ...T.caption, fontSize: 10, color: '#FFFFFF' },
    coverTitle: { ...T.bodyB, fontSize: 15, lineHeight: 19, color: '#FFFFFF', marginTop: 2 },
    coverRate: { ...T.num, fontSize: 30, lineHeight: 34, color: '#FFFFFF', fontVariant: ['tabular-nums'] },
    coverPeriod: { ...T.caption, fontSize: 10, color: '#FFFFFF' },
    board: { height: 13, borderRadius: 3, backgroundColor: '#B8ADBB' },
    detail: { gap: 10 },
    pill: { alignSelf: 'flex-start', backgroundColor: V4.redSoft, borderRadius: R4.full, paddingHorizontal: 11, paddingVertical: 5 },
    pillText: { ...T.caption, color: V4.red },
    title: { ...T.title, color: V4.ink },
    headline: { ...T.bodyB, color: V4.ink2 },
    stats: { flexDirection: 'row', gap: 8 },
    stat: { flex: 1, backgroundColor: V4.bg, borderRadius: R4.md, borderCurve: 'continuous', padding: 12, justifyContent: 'space-between', gap: 2 },
    statWide: { flex: 2 },
    statNum: { ...T.num, fontSize: 20, lineHeight: 25, color: V4.ink, fontVariant: ['tabular-nums'] },
    statText: { ...T.bodyB, fontSize: 15, color: V4.ink },
    statLabel: { ...T.caption, color: V4.ink2 },
});
