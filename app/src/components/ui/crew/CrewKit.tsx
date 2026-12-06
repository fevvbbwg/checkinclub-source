import React, { useEffect, useState } from 'react';
import {
    Image,
    LayoutChangeEvent,
    RefreshControl,
    ScrollView,
    StyleProp,
    StyleSheet,
    Text,
    View,
    ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
    Extrapolation,
    FadeInDown,
    interpolate,
    useAnimatedScrollHandler,
    useAnimatedStyle,
    useSharedValue,
    withSpring,
} from 'react-native-reanimated';
import { BlurView } from 'expo-blur';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Canvas, LinearGradient, Rect, vec } from '@shopify/react-native-skia';

import Aura from '@components/v4/Aura';
import IconButton from '@components/v4/IconButton';
import Press from '@components/v4/Press';
import Supervisor from '@components/supervisor/Supervisor';
import { RACERS } from '@components/supervisor/config';
import { useSupervisor } from '@/context/SupervisorContext';
import crewService from '@/services/CrewService';
import { remapColorValue } from '@/constants/colorRemap';
import { API_BASE_URL } from '@/services/api';
import { resolveImageUrl } from '@utils/image';
import { L4, R4, S4, Spring, T, V4 } from '@/constants/v4';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

export const rise = (i: number) => FadeInDown.delay(40 + Math.min(i, 8) * 60).springify().damping(18);

const BAR = 52;

/** 체크인 사진 주소. 절대 주소엔 업로드 당시의 랜 IP 가 박혀 있어서 지금 호스트로 갈아끼운다 */
export function fullImageUrl(url?: string | null) {
    if (!url) return null;
    if (url.startsWith('http')) return resolveImageUrl(url) || null;
    const path = url.startsWith('/') ? url : `/images/checkins/${url}`;
    return `${API_BASE_URL}${path}`;
}

/* ───────── 날짜 · 시간 ───────── */

/** 서울 기준 오늘 'YYYY-MM-DD' */
export const kstToday = () => new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);

export function kstDayKey(offsetDays: number) {
    return new Date(Date.now() + 9 * 3600 * 1000 - offsetDays * 86400000).toISOString().slice(0, 10);
}

const WEEKDAY = ['일', '월', '화', '수', '목', '금', '토'];

export function weekdayOf(dayKey: string) {
    return WEEKDAY[new Date(`${dayKey}T00:00:00Z`).getUTCDay()];
}

/** 체크인 시각 문자열에서 서울 기준 날짜를 뽑는다. 날짜만 오면 그대로 */
export function dayKeyOf(s?: string | null) {
    if (!s) return '';
    if (s.length <= 10) return s.slice(0, 10);
    const t = new Date(s).getTime();
    if (Number.isNaN(t)) return s.slice(0, 10);
    // 시간대가 없는 문자열은 이미 서울 시각으로 온다
    if (!/[zZ]|[+-]\d\d:?\d\d$/.test(s)) return s.slice(0, 10);
    return new Date(t + 9 * 3600 * 1000).toISOString().slice(0, 10);
}

export function timeAgo(s?: string | null) {
    if (!s) return '';
    if (s.length <= 10) {
        const key = s.slice(0, 10);
        if (key === kstToday()) return '오늘';
        if (key === kstDayKey(1)) return '어제';
        return monthDay(key);
    }
    const t = new Date(s).getTime();
    if (Number.isNaN(t)) return '';
    const diff = (Date.now() - t) / 1000;
    if (diff < 60) return '방금 전';
    if (diff < 3600) return `${Math.floor(diff / 60)}분 전`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}시간 전`;
    if (diff < 86400 * 7) return `${Math.floor(diff / 86400)}일 전`;
    return monthDay(dayKeyOf(s));
}

export function monthDay(s?: string | null) {
    if (!s) return '';
    const [, m, d] = s.slice(0, 10).split('-').map(Number);
    if (!m || !d) return '';
    return `${m}월 ${d}일`;
}

/** '오늘 오후 2:12' 처럼 — 시각이 없으면 날짜만 */
export function postTime(s?: string | null) {
    if (!s) return '';
    const key = dayKeyOf(s);
    const head = key === kstToday() ? '오늘' : key === kstDayKey(1) ? '어제' : monthDay(key);
    const m = /T?(\d{2}):(\d{2})/.exec(s.length > 10 ? s.slice(10) : '');
    if (!m) return head;
    let h = Number(m[1]);
    if (/[zZ]|[+-]\d\d:?\d\d$/.test(s)) h = (h + 9) % 24;
    const ap = h < 12 ? '오전' : '오후';
    const h12 = h % 12 === 0 ? 12 : h % 12;
    return `${head} ${ap} ${h12}:${m[2]}`;
}

/* ───────── 화면 껍데기 ───────── */

/**
 * 크루 화면의 껍데기. 가운데 제목이 처음부터 떠 있고(크루 이름이 곧 화면 이름이라서),
 * 스크롤하면 바 뒤에 유리 막이 깔린다. 머리의 빛은 스크롤보다 느리게 따라온다.
 */
export function CrewScreen({
    title,
    titleExtra,
    backIcon = 'chevron-back',
    onBack,
    showBack = true,
    right,
    footer,
    refreshing,
    onRefresh,
    contentStyle,
    children,
}: {
    title?: string;
    titleExtra?: string;
    backIcon?: IconName;
    onBack?: () => void;
    showBack?: boolean;
    right?: React.ReactNode;
    /** 바닥에 떠 있는 버튼 자리 */
    footer?: React.ReactNode;
    refreshing?: boolean;
    onRefresh?: () => void;
    contentStyle?: StyleProp<ViewStyle>;
    children?: React.ReactNode;
}) {
    const insets = useSafeAreaInsets();
    const y = useSharedValue(0);
    const top = insets.top + BAR;

    const onScroll = useAnimatedScrollHandler((e) => {
        y.value = e.contentOffset.y;
    });

    const back = onBack ?? (() =>
        router.canGoBack() ? router.back() : router.replace('/crew/FindCrewScreen' as any));

    const barBg = useAnimatedStyle(() => ({
        opacity: interpolate(y.value, [10, 60], [0, 1], Extrapolation.CLAMP),
    }));
    const auraStyle = useAnimatedStyle(() => ({
        transform: [
            { translateY: y.value > 0 ? -y.value * 0.45 : 0 },
            { scale: interpolate(y.value, [-160, 0], [1.25, 1], Extrapolation.CLAMP) },
        ],
    }));

    return (
        <View style={styles.root}>
            <Animated.View style={[StyleSheet.absoluteFill, auraStyle]} pointerEvents="none">
                <Aura height={top + 300} />
            </Animated.View>

            <Animated.ScrollView
                onScroll={onScroll}
                scrollEventThrottle={16}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="interactive"
                contentContainerStyle={[
                    styles.scroll,
                    { paddingTop: top + 8, paddingBottom: footer ? 130 + insets.bottom : L4.scrollBottom },
                    contentStyle,
                ]}
                refreshControl={
                    onRefresh
                        ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={V4.red} progressViewOffset={top} />
                        : undefined
                }
            >
                {children}
            </Animated.ScrollView>

            <View style={[styles.bar, { height: top, paddingTop: insets.top }]} pointerEvents="box-none">
                <Animated.View style={[StyleSheet.absoluteFill, barBg]} pointerEvents="none">
                    <BlurView intensity={40} tint="light" style={StyleSheet.absoluteFill} />
                    <View style={styles.barTint} />
                    <View style={styles.barLine} />
                </Animated.View>
                <View style={styles.side}>
                    {showBack && <IconButton icon={backIcon} onPress={back} />}
                </View>
                <View style={styles.barCenter}>
                    {!!title && <Text style={styles.barTitle} numberOfLines={1}>{title}</Text>}
                    {!!titleExtra && <Text style={styles.barExtra}>{titleExtra}</Text>}
                </View>
                <View style={[styles.side, styles.sideRight]}>{right}</View>
            </View>

            {footer ? (
                <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 14) }]} pointerEvents="box-none">
                    <PageFade />
                    {footer}
                </View>
            ) : null}
        </View>
    );
}

function alpha(color: string, a: number) {
    if (!color.startsWith('#')) return color;
    const n = parseInt(color.slice(1), 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

/** 바닥 버튼 뒤로 바탕색이 서서히 차오른다 — 스크롤한 글이 버튼과 겹쳐 보이지 않게 */
function PageFade() {
    const [box, setBox] = useState({ w: 0, h: 0 });
    const page = (remapColorValue(V4.page) as string) ?? V4.page;
    return (
        <View
            pointerEvents="none"
            style={[StyleSheet.absoluteFill, { top: -28 }]}
            onLayout={(e) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
        >
            {box.w > 0 && (
                <Canvas style={{ width: box.w, height: box.h }}>
                    <Rect x={0} y={0} width={box.w} height={box.h}>
                        <LinearGradient
                            start={vec(0, 0)}
                            end={vec(0, box.h)}
                            colors={[alpha(page, 0), alpha(page, 0.92), page]}
                            positions={[0, 0.4, 1]}
                        />
                    </Rect>
                </Canvas>
            )}
        </View>
    );
}

/* ───────── 크루 상세 탭 ───────── */

/**
 * 가로로 흐르는 탭. 고른 칸 뒤로 먹색 알약이 스프링으로 미끄러져 간다.
 * 칸마다 글자 폭이 달라서 폭도 같이 늘었다 줄었다 한다.
 */
export function CrewTabs<K extends string>({
    tabs,
    active,
    onChange,
}: {
    tabs: { key: K; label: string }[];
    active: K;
    onChange: (k: K) => void;
}) {
    const [layouts, setLayouts] = useState<Record<string, { x: number; w: number }>>({});
    const x = useSharedValue(0);
    const w = useSharedValue(0);
    const ready = useSharedValue(0);
    const scrollRef = React.useRef<any>(null);

    useEffect(() => {
        const l = layouts[active];
        if (!l) return;
        if (ready.value === 0) {
            x.value = l.x;
            w.value = l.w;
            ready.value = 1;
        } else {
            x.value = withSpring(l.x, Spring.bouncy);
            w.value = withSpring(l.w, Spring.bouncy);
        }
        scrollRef.current?.scrollTo({ x: Math.max(0, l.x - 80), animated: true });
    }, [active, layouts, ready, w, x]);

    const pill = useAnimatedStyle(() => ({
        opacity: ready.value,
        width: w.value,
        transform: [{ translateX: x.value }],
    }));

    return (
        <ScrollView
            ref={scrollRef}
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.tabScroll}
            contentContainerStyle={styles.tabRow}
        >
            <Animated.View pointerEvents="none" style={[styles.tabPill, pill]} />
            {tabs.map((t) => {
                const on = t.key === active;
                return (
                    <Press
                        key={t.key}
                        scale={0.92}
                        haptic="select"
                        onPress={() => onChange(t.key)}
                        onLayout={(e: LayoutChangeEvent) => {
                            const { x: lx, width } = e.nativeEvent.layout;
                            setLayouts((p) => (p[t.key]?.x === lx && p[t.key]?.w === width ? p : { ...p, [t.key]: { x: lx, w: width } }));
                        }}
                        style={styles.tab}
                        accessibilityRole="tab"
                        accessibilityState={{ selected: on }}
                    >
                        <Text style={[styles.tabText, on && styles.tabTextOn]}>{t.label}</Text>
                    </Press>
                );
            })}
        </ScrollView>
    );
}

/* ───────── 머리 · 줄 ───────── */

export function SectionHead({
    icon,
    iconColor = V4.red,
    title,
    right,
    onRightPress,
    inCard = false,
    style,
}: {
    icon?: IconName;
    iconColor?: string;
    title: string;
    right?: string;
    onRightPress?: () => void;
    inCard?: boolean;
    style?: StyleProp<ViewStyle>;
}) {
    return (
        <View style={[styles.head, inCard ? styles.headInCard : styles.headOut, style]}>
            {icon ? <Ionicons name={icon} size={18} color={iconColor} /> : null}
            <Text style={styles.headTitle} numberOfLines={1}>{title}</Text>
            {right ? (
                onRightPress ? (
                    <Press scale={0.92} onPress={onRightPress} hitSlop={10}>
                        <Text style={styles.headRight}>{right}</Text>
                    </Press>
                ) : (
                    <Text style={styles.headRight}>{right}</Text>
                )
            ) : null}
        </View>
    );
}

/** 카드 안의 한 줄. 첫 줄만 위 선이 없다 */
export function Row({
    left,
    title,
    sub,
    right,
    onPress,
    first,
    style,
}: {
    left?: React.ReactNode;
    title: string;
    sub?: string | null;
    right?: React.ReactNode;
    onPress?: () => void;
    first?: boolean;
    style?: StyleProp<ViewStyle>;
}) {
    const body = (
        <>
            {left}
            <View style={styles.flex}>
                <Text style={styles.rowTitle} numberOfLines={2}>{title}</Text>
                {!!sub && <Text style={styles.rowSub} numberOfLines={2}>{sub}</Text>}
            </View>
            {right}
        </>
    );
    const s = [styles.row, !first && styles.rowLine, style];
    if (onPress) {
        return <Press scale={0.98} onPress={onPress} style={s}>{body}</Press>;
    }
    return <View style={s}>{body}</View>;
}

/* ───────── 알약 ───────── */

export function Pill({ label, tone = 'plain' }: { label: string; tone?: 'plain' | 'ok' | 'acc' | 'red' }) {
    return (
        <View style={[styles.pill, tone === 'acc' && styles.pillAcc, tone === 'red' && styles.pillRed]}>
            <Text
                style={[
                    styles.pillText,
                    tone === 'ok' && styles.pillTextOk,
                    tone === 'acc' && styles.pillTextAcc,
                    tone === 'red' && styles.pillTextRed,
                ]}
            >
                {label}
            </Text>
        </View>
    );
}

const STATUS: Record<string, { label: string; tone: 'plain' | 'ok' | 'acc' }> = {
    RECRUITING: { label: '모집중', tone: 'acc' },
    WAITING_TO_START: { label: '시작 대기', tone: 'plain' },
    IN_PROGRESS: { label: '활동중', tone: 'ok' },
    COMPLETED: { label: '종료', tone: 'plain' },
};

export const statusLabel = (s?: string | null) => (STATUS[s ?? ''] ?? STATUS.RECRUITING).label;

export function StatusPill({ status }: { status?: string | null }) {
    const m = STATUS[status ?? ''] ?? STATUS.RECRUITING;
    return <Pill label={m.label} tone={m.tone} />;
}

/* ───────── 얼굴 ───────── */

/** 크루 머리글자 동그라미 — 표지 사진이 있으면 사진 */
export function CrewInitial({ name, cover, size = 46 }: { name?: string; cover?: string | null; size?: number }) {
    if (cover) {
        return <Image source={{ uri: cover }} style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: V4.surface }} />;
    }
    return (
        <View style={[styles.initial, { width: size, height: size, borderRadius: size / 2 }]}>
            <Text style={[styles.initialText, { fontSize: Math.round(size * 0.38) }]}>{String(name ?? '?').slice(0, 1)}</Text>
        </View>
    );
}

/** 사람 얼굴. 프로필 사진이 없으면 레이서 캐릭터가 대신 선다 — 같은 사람은 늘 같은 캐릭터 */
export function MemberFace({
    uri,
    seed,
    size = 44,
    me = false,
}: {
    uri?: string | null;
    seed?: number | string | null;
    size?: number;
    /** 나는 내 감독관으로 */
    me?: boolean;
}) {
    const { supervisor } = useSupervisor();
    if (uri) {
        return <Image source={{ uri }} style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: V4.surface }} />;
    }
    const n = typeof seed === 'number' ? seed : String(seed ?? '').split('').reduce((a, c) => a + c.charCodeAt(0), 0);
    const config = me ? supervisor : RACERS[Math.abs(n) % RACERS.length];
    return (
        <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
            <Supervisor config={config} size={size * 1.12} still interactive={false} />
        </View>
    );
}

/* ───────── 숫자 칸 ───────── */

export function StatTiles({
    items,
    onCard = false,
}: {
    items: { value: string; label: string; hot?: boolean }[];
    /** 흰 카드 안이면 회색 면 */
    onCard?: boolean;
}) {
    return (
        <View style={styles.stats}>
            {items.map((s) => (
                <View key={s.label} style={[styles.stat, onCard ? styles.statSoft : styles.statWhite]}>
                    <Text style={[styles.statNum, s.hot && { color: V4.red }]} numberOfLines={1} adjustsFontSizeToFit>
                        {s.value}
                    </Text>
                    <Text style={styles.statLabel} numberOfLines={1}>{s.label}</Text>
                </View>
            ))}
        </View>
    );
}

/* ───────── 감독관 한마디 ───────── */

/** 위에서 연한 빨강이 내려와 흰 면으로 녹는 카드 바탕 */
function TintFade({ height = 130 }: { height?: number }) {
    const [w, setW] = useState(0);
    return (
        <View style={StyleSheet.absoluteFill} pointerEvents="none" onLayout={(e) => setW(e.nativeEvent.layout.width)}>
            {w > 0 && (
                <Canvas style={{ width: w, height }}>
                    <Rect x={0} y={0} width={w} height={height}>
                        <LinearGradient
                            start={vec(0, 0)}
                            end={vec(0, height)}
                            colors={[remapColorValue(V4.redTint) as string, remapColorValue(V4.bg) as string]}
                        />
                    </Rect>
                </Canvas>
            )}
        </View>
    );
}

/**
 * 감독관이 크루에 대해 한마디 하는 카드. 위쪽이 연한 빨강으로 물든다.
 * 문장은 화면이 가진 숫자로만 만든다 — 없는 사실을 말하지 않는다.
 */
export function SaysCard({
    text,
    label,
    onPress,
    cta,
    style,
}: {
    text: string;
    /** 위 빨간 줄 — 없으면 감독관 이름 */
    label?: string;
    onPress?: () => void;
    cta?: string;
    style?: StyleProp<ViewStyle>;
}) {
    const { supervisor } = useSupervisor();
    const inner = (
        <>
            <TintFade />
            <View style={styles.saysRow}>
                <Supervisor config={supervisor} size={58} glow={0.5} interactive={false} />
                <View style={styles.flex}>
                    <Text style={styles.saysName}>{label ?? `${supervisor.name} · AI 감독관`}</Text>
                    <Text style={styles.saysText}>{text}</Text>
                    {!!cta && (
                        <View style={styles.saysCta}>
                            <Text style={styles.saysCtaText}>{cta}</Text>
                            <Ionicons name="chevron-forward" size={13} color={V4.red} />
                        </View>
                    )}
                </View>
            </View>
        </>
    );
    const s = [styles.says, S4.red, style];
    if (onPress) return <Press scale={0.98} onPress={onPress} style={s}>{inner}</Press>;
    return <View style={s}>{inner}</View>;
}

/** 감독관 한 줄 — 카드 없이 화면 위에 바로 */
export function SaysLine({ text }: { text: string }) {
    const { supervisor } = useSupervisor();
    return (
        <View style={styles.saysLine}>
            <Supervisor config={supervisor} size={60} glow={0.5} interactive={false} />
            <View style={styles.flex}>
                <Text style={styles.saysName}>{supervisor.name} · AI 감독관</Text>
                <Text style={styles.saysText}>{text}</Text>
            </View>
        </View>
    );
}

/** 몇 단계 중 어디인지 — 칸이 채워질 때 스프링으로 늘어난다 */
export function StepBar({ total, at }: { total: number; at: number }) {
    return (
        <View style={styles.steps}>
            {Array.from({ length: total }).map((_, i) => (
                <StepCell key={i} on={i < at} />
            ))}
        </View>
    );
}

function StepCell({ on }: { on: boolean }) {
    const p = useSharedValue(on ? 1 : 0);
    useEffect(() => {
        p.value = withSpring(on ? 1 : 0, Spring.gentle);
    }, [on, p]);
    const fill = useAnimatedStyle(() => ({ transform: [{ scaleX: p.value }] }));
    return (
        <View style={styles.stepCell}>
            <Animated.View style={[styles.stepFill, fill]} />
        </View>
    );
}

/** 고르는 알약. 고른 칸만 먹색으로 차오른다 */
export function PickChip({
    label,
    active,
    onPress,
    onCard = true,
}: {
    label: string;
    active: boolean;
    onPress: () => void;
    onCard?: boolean;
}) {
    return (
        <Press
            scale={0.93}
            haptic="select"
            onPress={onPress}
            style={[styles.pick, onCard ? styles.pickSoft : styles.pickWhite, active && styles.pickOn]}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
        >
            <Text style={[styles.pickText, active && styles.pickTextOn]}>{label}</Text>
        </Press>
    );
}

/** 트랙 테마 키(RUNNING)를 화면 이름(달리기)으로 */
export function useThemeLabels() {
    const [labels, setLabels] = useState<Record<string, string>>({});
    useEffect(() => {
        crewService.getTrackThemes()
            .then((list) => setLabels(Object.fromEntries(list.map((t) => [t.key, t.label]))))
            .catch(() => {});
    }, []);
    return (key?: string | null) => (key ? labels[key] ?? key : '');
}

/* ───────── 감독관이 할 말 ───────── */

/**
 * 최근 7일 체크인을 요일로 모아 가장 비는 요일을 찾는다.
 * 숫자가 모자라면 말하지 않는다(null).
 */
export function quietDayLine(feeds: any[], memberCount: number): { text: string; day: string } | null {
    if (!feeds?.length || memberCount <= 0) return null;
    const days = Array.from({ length: 7 }, (_, i) => kstDayKey(6 - i));
    const who: Record<string, Set<string>> = {};
    days.forEach((d) => { who[d] = new Set(); });
    feeds.forEach((f) => {
        const k = dayKeyOf(f.checkinDate ?? f.checkinTime ?? f.createdAt);
        if (who[k]) who[k].add(String(f.userId ?? f.nickname ?? ''));
    });
    const counts = days.slice(0, 6).map((d) => ({ d, n: who[d].size }));
    const total = counts.reduce((s, c) => s + c.n, 0);
    if (total === 0) return null;
    const low = counts.reduce((a, b) => (b.n < a.n ? b : a));
    const high = Math.max(...counts.map((c) => c.n));
    if (high === low.n) return null;
    const day = weekdayOf(low.d);
    return {
        day,
        text: low.n === 0
            ? `최근 일주일 중 ${day}요일엔 체크인한 멤버가 없었어요. ${day}요일 코스를 가볍게 해 볼까요?`
            : `최근 일주일 중 ${day}요일 체크인이 가장 적었어요(${low.n}명). ${day}요일 코스를 가볍게 해 볼까요?`,
    };
}

const styles = StyleSheet.create({
    flex: { flex: 1 },
    root: { flex: 1, backgroundColor: V4.page },
    scroll: { flexGrow: 1, paddingHorizontal: L4.pad, gap: 14 },

    bar: {
        position: 'absolute', top: 0, left: 0, right: 0,
        flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12,
    },
    barTint: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(255,255,255,0.72)' },
    barLine: {
        position: 'absolute', left: 0, right: 0, bottom: 0,
        height: StyleSheet.hairlineWidth, backgroundColor: V4.line,
    },
    side: { width: 96, flexDirection: 'row', alignItems: 'center', gap: 8 },
    sideRight: { justifyContent: 'flex-end' },
    barCenter: { flex: 1, flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', gap: 6 },
    barTitle: { ...T.h, fontSize: 17, color: V4.ink, flexShrink: 1 },
    barExtra: { ...T.bodyB, color: V4.ink3 },

    footer: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: L4.pad, paddingTop: 10 },

    tabScroll: { marginHorizontal: -L4.pad, flexGrow: 0 },
    tabRow: { paddingHorizontal: L4.pad - 6, alignItems: 'center' },
    tabPill: {
        position: 'absolute', left: 0, top: 0, bottom: 0,
        backgroundColor: V4.ink, borderRadius: R4.full,
    },
    tab: { paddingHorizontal: 14, height: 40, justifyContent: 'center' },
    tabText: { ...T.bodyB, fontFamily: 'WantedSans-Medium', fontSize: 15, color: V4.ink },
    tabTextOn: { fontFamily: 'WantedSans-Bold', color: V4.bg },

    head: { flexDirection: 'row', alignItems: 'center', gap: 7 },
    headOut: { paddingHorizontal: 4, marginTop: 8 },
    headInCard: { marginBottom: 4 },
    headTitle: { flex: 1, ...T.h, fontFamily: 'WantedSans-Bold', fontSize: 17, color: V4.ink },
    headRight: { ...T.bodyB, color: V4.ink },

    row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 66, paddingVertical: 10 },
    rowLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: V4.line },
    rowTitle: { ...T.bodyB, fontSize: 15, lineHeight: 21, color: V4.ink },
    rowSub: { ...T.small, fontSize: 13, lineHeight: 18, color: V4.ink3, marginTop: 2 },

    pill: {
        borderRadius: R4.full, paddingHorizontal: 11, paddingVertical: 4,
        backgroundColor: V4.surface,
    },
    pillAcc: { backgroundColor: V4.redSoft },
    pillRed: { backgroundColor: V4.red },
    pillText: { ...T.caption, fontSize: 12.5, lineHeight: 17, color: V4.ink2 },
    pillTextOk: { color: V4.ok },
    pillTextAcc: { color: V4.redDeep },
    pillTextRed: { color: V4.onRed },

    initial: { backgroundColor: V4.redSoft, alignItems: 'center', justifyContent: 'center' },
    initialText: { fontFamily: 'WantedSans-Bold', color: V4.ink },

    stats: { flexDirection: 'row', gap: 10 },
    stat: { flex: 1, borderRadius: 20, borderCurve: 'continuous', paddingHorizontal: 14, paddingVertical: 12, gap: 1 },
    statWhite: { backgroundColor: V4.bg, ...S4.card },
    statSoft: { backgroundColor: V4.surface },
    statNum: { ...T.num, fontSize: 24, lineHeight: 30, color: V4.ink, fontVariant: ['tabular-nums'] },
    statLabel: { ...T.small, color: V4.ink3 },

    says: {
        backgroundColor: V4.bg, borderRadius: R4.card, borderCurve: 'continuous',
        padding: 16, overflow: 'hidden',
    },
    saysRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    saysLine: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    saysName: { ...T.caption, fontSize: 13, lineHeight: 18, fontFamily: 'WantedSans-Bold', color: V4.red },
    saysText: { ...T.body, fontSize: 15, lineHeight: 22, color: V4.ink, marginTop: 2 },
    saysCta: { flexDirection: 'row', alignItems: 'center', gap: 2, marginTop: 8 },
    saysCtaText: { ...T.caption, fontSize: 12.5, color: V4.red },

    steps: { flexDirection: 'row', gap: 6 },
    stepCell: { flex: 1, height: 6, borderRadius: 3, backgroundColor: V4.redTint, overflow: 'hidden' },
    stepFill: { flex: 1, backgroundColor: V4.red, borderRadius: 3, transformOrigin: 'left' },

    pick: { borderRadius: R4.full, paddingHorizontal: 16, paddingVertical: 10 },
    pickSoft: { backgroundColor: V4.surface },
    pickWhite: { backgroundColor: V4.bg },
    pickOn: { backgroundColor: V4.ink },
    pickText: { ...T.small, fontSize: 14, lineHeight: 19, color: V4.ink },
    pickTextOn: { fontFamily: 'WantedSans-SemiBold', color: V4.bg },
});
