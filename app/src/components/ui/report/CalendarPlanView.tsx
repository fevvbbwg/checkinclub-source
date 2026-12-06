import React, { useEffect, useState } from 'react';
import { LayoutChangeEvent, StyleProp, StyleSheet, Text, useWindowDimensions, View, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
    AnimatedRef,
    Extrapolation,
    FadeIn,
    FadeInDown,
    interpolate,
    LinearTransition,
    SharedValue,
    useAnimatedReaction,
    useAnimatedRef,
    useAnimatedScrollHandler,
    useAnimatedStyle,
    useReducedMotion,
    useSharedValue,
    withDelay,
    withRepeat,
    withSequence,
    withSpring,
    withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import { BlurView } from 'expo-blur';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Aura from '@components/v4/Aura';
import Card from '@components/v4/Card';
import IconButton from '@components/v4/IconButton';
import Press, { haptic } from '@components/v4/Press';
import { storage } from '@utils/storage';
import { PlanLevel, ReportDetail, ReportPlanDay } from '@/types/report';
import { Ease, R4, S4, Spring, T, V4 } from '@/constants/v4';

const BAR = 52;

/* ───────── 리포트 화면 공용 껍데기 ───────── */

type ShellValue = { y: SharedValue<number>; top: number; reduced: boolean };
const ShellCtx = React.createContext<ShellValue | null>(null);
export const useShell = () => React.useContext(ShellCtx);

const ShownCtx = React.createContext<SharedValue<number> | null>(null);
/** Rise 안쪽에서 나타남 진행도(0→1)를 읽는다. 막대가 이 값을 따라 자란다 */
export const useShown = () => React.useContext(ShownCtx);

/**
 * 리포트 전문의 껍데기. 위쪽 바는 늘 떠 있고, 스크롤하면 유리 바탕과 작은 제목이 나타난다.
 * 목차처럼 화면에 고정되는 요소는 overlay 로 받는다.
 */
export function ReportShell({
    barTitle,
    barTitleFixed = false,
    right,
    aura = true,
    scrollRef,
    overlay,
    children,
}: {
    barTitle?: string;
    /** 처음부터 위쪽 바에 제목을 보인다 */
    barTitleFixed?: boolean;
    right?: React.ReactNode;
    aura?: boolean;
    scrollRef?: AnimatedRef<Animated.ScrollView>;
    overlay?: React.ReactNode;
    children: React.ReactNode;
}) {
    const insets = useSafeAreaInsets();
    const reduced = useReducedMotion();
    const y = useSharedValue(0);
    const ownRef = useAnimatedRef<Animated.ScrollView>();
    const top = insets.top + BAR;

    const onScroll = useAnimatedScrollHandler((e) => {
        y.value = e.contentOffset.y;
    });

    const barBg = useAnimatedStyle(() => ({
        opacity: interpolate(y.value, [20, 70], [0, 1], Extrapolation.CLAMP),
    }));
    const titleStyle = useAnimatedStyle(() => ({
        opacity: barTitleFixed ? 1 : interpolate(y.value, [60, 100], [0, 1], Extrapolation.CLAMP),
        transform: [{ translateY: barTitleFixed ? 0 : interpolate(y.value, [60, 100], [8, 0], Extrapolation.CLAMP) }],
    }));
    const auraStyle = useAnimatedStyle(() => ({
        transform: [{ translateY: y.value > 0 ? -y.value * 0.45 : 0 }],
    }));

    const back = () => (router.canGoBack() ? router.back() : router.replace('/report/shelf' as any));

    return (
        <ShellCtx.Provider value={{ y, top, reduced }}>
            <View style={shell.root}>
                {aura && (
                    <Animated.View style={[StyleSheet.absoluteFill, auraStyle]} pointerEvents="none">
                        <Aura height={top + 300} />
                    </Animated.View>
                )}
                <Animated.ScrollView
                    ref={scrollRef ?? ownRef}
                    onScroll={onScroll}
                    scrollEventThrottle={16}
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={[shell.scroll, { paddingTop: top, paddingBottom: insets.bottom + 48 }]}
                >
                    {children}
                </Animated.ScrollView>

                {overlay}

                <View style={[shell.bar, { height: top, paddingTop: insets.top }]} pointerEvents="box-none">
                    <Animated.View style={[StyleSheet.absoluteFill, barBg]} pointerEvents="none">
                        <BlurView intensity={40} tint="light" style={StyleSheet.absoluteFill} />
                        <View style={shell.barTint} />
                        <View style={shell.barLine} />
                    </Animated.View>
                    <View style={shell.side}>
                        <IconButton icon="chevron-back" onPress={back} />
                    </View>
                    <Animated.Text style={[shell.barTitle, titleStyle]} numberOfLines={1}>{barTitle}</Animated.Text>
                    <View style={[shell.side, shell.sideRight]}>{right}</View>
                </View>
            </View>
        </ShellCtx.Provider>
    );
}

/**
 * 스크롤해서 화면에 들어올 때 한 번 떠오른다. ReportShell 본문의 바로 아래 자식이어야 위치가 맞는다.
 * onY 로 본문 기준 위치를 알려 준다 — 목차가 이 값으로 이동한다.
 */
export function Rise({
    children,
    delay = 0,
    onY,
    style,
}: {
    children: React.ReactNode;
    delay?: number;
    onY?: (y: number) => void;
    style?: StyleProp<ViewStyle>;
}) {
    const ctx = useShell();
    const { height } = useWindowDimensions();
    const at = useSharedValue(-1);
    const p = useSharedValue(ctx?.reduced ? 1 : 0);

    useAnimatedReaction(
        () => {
            if (at.value < 0) return false;
            if (!ctx) return true;
            return ctx.y.value + height * 0.9 > at.value + ctx.top;
        },
        (show, prev) => {
            if (show && !prev && p.value === 0) p.value = withDelay(delay, withSpring(1, Spring.gentle));
        },
    );

    const anim = useAnimatedStyle(() => ({
        opacity: Math.min(1, p.value * 1.4),
        transform: [{ translateY: (1 - p.value) * 28 }],
    }));

    const onLayout = (e: LayoutChangeEvent) => {
        at.value = e.nativeEvent.layout.y;
        onY?.(e.nativeEvent.layout.y);
    };

    return (
        <ShownCtx.Provider value={p}>
            <Animated.View onLayout={onLayout} style={[style, anim]}>{children}</Animated.View>
        </ShownCtx.Provider>
    );
}

let gradSeq = 0;

/** AI 가 쓴 카드 — 위쪽에 연한 빨강이 번지고, 빛 한 덩이가 천천히 떠다닌다 */
export function AiCard({ label, children, style }: { label: string; children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
    const ctx = useShell();
    const id = React.useMemo(() => `rpai${gradSeq++}`, []);
    const drift = useSharedValue(0);

    useEffect(() => {
        if (ctx?.reduced) return;
        drift.value = withRepeat(withSequence(
            withTiming(1, { duration: 3500, easing: Ease.out }),
            withTiming(0, { duration: 3500, easing: Ease.out }),
        ), -1);
    }, [drift, ctx?.reduced]);

    const orb = useAnimatedStyle(() => ({
        transform: [{ translateX: drift.value * 26 }, { translateY: drift.value * 14 }],
    }));

    return (
        <Card padding={18} style={[ai.card, style]}>
            <View style={ai.wash} pointerEvents="none">
                <Svg width="100%" height="100%">
                    <Defs>
                        <LinearGradient id={`${id}l`} x1="0" y1="0" x2="0" y2="1">
                            <Stop offset="0" stopColor={V4.redTint} />
                            <Stop offset="1" stopColor={V4.bg} />
                        </LinearGradient>
                    </Defs>
                    <Rect width="100%" height="100%" fill={`url(#${id}l)`} />
                </Svg>
            </View>
            <Animated.View style={[ai.orb, orb]} pointerEvents="none">
                <Svg width={200} height={200}>
                    <Defs>
                        <RadialGradient id={`${id}r`} cx="50%" cy="50%" r="50%">
                            <Stop offset="0" stopColor={V4.rose} stopOpacity={0.32} />
                            <Stop offset="1" stopColor={V4.rose} stopOpacity={0} />
                        </RadialGradient>
                    </Defs>
                    <Rect width={200} height={200} fill={`url(#${id}r)`} />
                </Svg>
            </Animated.View>
            <Text style={ai.label}>{label}</Text>
            {children}
        </Card>
    );
}

/** 회색 칸 숫자 하나 */
export function Stat({ value, label, onPage }: { value: string; label: string; onPage?: boolean }) {
    return (
        <View style={[statS.box, onPage && statS.onPage]}>
            <Text style={statS.value} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
            <Text style={statS.label} numberOfLines={1}>{label}</Text>
        </View>
    );
}

/** 왼쪽 이름, 오른쪽 값 한 줄 */
export function Pair({ k, v, wide }: { k: string; v: string; wide?: boolean }) {
    return (
        <View style={pair.row}>
            <Text style={[pair.k, wide && pair.kWide]}>{k}</Text>
            <Text style={[pair.v, wide && pair.vWide]}>{v}</Text>
        </View>
    );
}

/** 체크 원. 누르면 튀어 오르며 빨갛게 찬다 */
export function CheckRow({ text, done, onToggle, first }: { text: string; done: boolean; onToggle: () => void; first?: boolean }) {
    const s = useSharedValue(done ? 1 : 0);
    useEffect(() => {
        s.value = withSpring(done ? 1 : 0, Spring.bouncy);
    }, [done, s]);
    const mark = useAnimatedStyle(() => ({ transform: [{ scale: 0.4 + s.value * 0.6 }], opacity: s.value }));
    return (
        <Press
            scale={0.98}
            haptic="none"
            onPress={onToggle}
            style={[check.row, !first && check.divider]}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: done }}
        >
            <View style={[check.box, done && check.boxOn]}>
                <Animated.View style={mark}>
                    <Ionicons name="checkmark" size={14} color={V4.onRed} />
                </Animated.View>
            </View>
            <Text style={[check.text, done && check.textDone]}>{text}</Text>
        </Press>
    );
}

/** 마지막 한마디 — 가운데 따옴표 한 줄 */
export function Closing({ text }: { text: string }) {
    if (!text) return null;
    return <Text style={closingS.text}>“{text}”</Text>;
}

/** 'yyyy-mm-dd' 두 개를 '10월 26일~11월 1일' 로 */
export function periodKo(a: string, b: string) {
    const m1 = Number(a.slice(5, 7));
    const d1 = Number(a.slice(8, 10));
    const m2 = Number(b.slice(5, 7));
    const d2 = Number(b.slice(8, 10));
    return m1 === m2 ? `${m1}월 ${d1}일~${d2}일` : `${m1}월 ${d1}일~${m2}월 ${d2}일`;
}

const shell = StyleSheet.create({
    root: { flex: 1, backgroundColor: V4.page },
    scroll: { flexGrow: 1, paddingHorizontal: 16, gap: 14 },
    bar: { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12 },
    barTint: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(255,255,255,0.72)' },
    barLine: { position: 'absolute', left: 0, right: 0, bottom: 0, height: StyleSheet.hairlineWidth, backgroundColor: V4.line },
    side: { width: 96, flexDirection: 'row', alignItems: 'center', gap: 8 },
    sideRight: { justifyContent: 'flex-end' },
    barTitle: { flex: 1, textAlign: 'center', ...T.bodyB, color: V4.ink },
});

const ai = StyleSheet.create({
    card: { overflow: 'hidden', gap: 8, ...S4.card, shadowColor: V4.red, shadowOpacity: 0.14 },
    wash: { position: 'absolute', left: 0, right: 0, top: 0, height: 150 },
    orb: { position: 'absolute', left: -50, top: -110 },
    label: { ...T.caption, fontSize: 12, color: V4.red },
});

const statS = StyleSheet.create({
    box: {
        flex: 1, minWidth: 0, backgroundColor: V4.surface, borderRadius: 18, borderCurve: 'continuous',
        paddingHorizontal: 12, paddingVertical: 11,
    },
    onPage: { backgroundColor: V4.bg, ...S4.card },
    value: { ...T.num, fontSize: 21, lineHeight: 27, letterSpacing: -0.9, color: V4.ink, fontVariant: ['tabular-nums'] },
    label: { ...T.caption, fontFamily: 'WantedSans-Medium', fontSize: 11.5, color: V4.ink2, marginTop: 1 },
});

const pair = StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, paddingVertical: 3 },
    k: { ...T.body, fontSize: 13.5, color: V4.ink2 },
    kWide: { ...T.caption, fontSize: 12.5, color: V4.ink3, width: 64 },
    v: { ...T.bodyB, fontSize: 13.5, color: V4.ink, textAlign: 'right', flexShrink: 1 },
    vWide: { flex: 1, textAlign: 'left', fontFamily: 'WantedSans' },
});

const check = StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48, paddingVertical: 6 },
    divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: V4.line },
    box: {
        width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, borderColor: V4.ink3,
        alignItems: 'center', justifyContent: 'center',
    },
    boxOn: { backgroundColor: V4.red, borderColor: V4.red },
    text: { flex: 1, ...T.body, fontSize: 14, color: V4.ink },
    textDone: { color: V4.ink3, textDecorationLine: 'line-through' },
});

const closingS = StyleSheet.create({
    text: { ...T.bodyB, fontSize: 15, lineHeight: 22, color: V4.ink, textAlign: 'center', marginVertical: 6, paddingHorizontal: 12 },
});

/* ───────── 캘린더 플랜 ───────── */

const LEVEL: Record<PlanLevel, { color: string; bg: string }> = {
    빡빡: { color: V4.red, bg: V4.redSoft },
    보통: { color: V4.ink2, bg: V4.surface },
    여유: { color: V4.ok, bg: V4.surface },
};

const FIRST_DAYS = 5;

const dateKo = (s: string) => `${Number(s.slice(5, 7))}월 ${Number(s.slice(8, 10))}일`;
const hours = (m: number) => (m === 0 ? '0시간' : m % 60 === 0 ? `${m / 60}시간` : `${(m / 60).toFixed(1)}시간`);

export default function CalendarPlanView({ detail, togglePin }: { detail: ReportDetail; togglePin: () => void }) {
    const { summary: s, content: c } = detail;
    const plan = c.plan!;
    const [open, setOpen] = useState<string | null>(plan.days[0]?.date ?? null);
    const [all, setAll] = useState(plan.days.length <= FIRST_DAYS);
    const [done, setDone] = useState<Record<string, boolean>>({});
    const key = `report.plan.${s.reportId}`;

    useEffect(() => {
        storage.getItem(key).then((v) => {
            if (!v) return;
            try {
                setDone(JSON.parse(v));
            } catch {
                // 망가진 값이면 처음부터
            }
        });
    }, [key]);

    const toggle = (id: string) => {
        const next = { ...done, [id]: !done[id] };
        haptic(next[id] ? 'medium' : 'select');
        setDone(next);
        storage.setItem(key, JSON.stringify(next)).catch(() => {});
    };

    const days = all ? plan.days : plan.days.slice(0, FIRST_DAYS);

    return (
        <ReportShell
            barTitle="캘린더 플랜"
            barTitleFixed
            right={
                <IconButton
                    icon={s.pinned ? 'pin' : 'pin-outline'}
                    color={s.pinned ? V4.red : V4.ink}
                    haptic="select"
                    onPress={togglePin}
                />
            }
        >
            <View style={cal.head}>
                <Text style={cal.eyebrow}>{dateKo(s.periodStart)}부터 {plan.days.length}일</Text>
                <Text style={cal.title}>{c.headline || s.title}</Text>
            </View>

            <Animated.View entering={FadeInDown.delay(60).springify().damping(18)} style={cal.stats}>
                <Stat onPage value={`${plan.busyPercent}%`} label="바쁨" />
                <Stat onPage value={`${plan.heavyCount}일`} label="빡빡한 날" />
                <Stat onPage value={plan.bestDay ? `${plan.bestDay}요일` : '–'} label="가장 좋은 날" />
            </Animated.View>

            {!!c.prescription?.title && (
                <Animated.View entering={FadeInDown.delay(120).springify().damping(18)}>
                    <AiCard label={c.aiGenerated ? 'AI 처방' : '처방'}>
                        <Text style={cal.rxTitle}>{c.prescription.title}</Text>
                        {!!c.prescription.detail && <Text style={cal.body}>{c.prescription.detail}</Text>}
                    </AiCard>
                </Animated.View>
            )}

            <Animated.View entering={FadeInDown.delay(180).springify().damping(18)}>
                <Card padding={18} style={cal.planCard}>
                    <Text style={cal.sec}>요일별 계획</Text>
                    {days.map((d, i) => (
                        <DayRow
                            key={d.date}
                            d={d}
                            first={i === 0}
                            open={open === d.date}
                            onToggle={() => setOpen(open === d.date ? null : d.date)}
                            done={done}
                            onCheck={toggle}
                        />
                    ))}
                    {!all && (
                        <Press haptic="select" onPress={() => setAll(true)} style={cal.more}>
                            <Text style={cal.moreText}>{plan.days.length - FIRST_DAYS}일 더 보기</Text>
                        </Press>
                    )}
                </Card>
            </Animated.View>

            {c.missions.length > 0 && (
                <Animated.View entering={FadeInDown.delay(240).springify().damping(18)}>
                    <Card padding={18}>
                        <Text style={cal.sec}>이번 주 미션</Text>
                        {c.missions.map((m, i) => (
                            <CheckRow key={m} first={i === 0} text={m} done={!!done[`m${i}`]} onToggle={() => toggle(`m${i}`)} />
                        ))}
                    </Card>
                </Animated.View>
            )}

            <Animated.View entering={FadeIn.delay(300)}>
                <Closing text={c.closing} />
                <Text style={cal.source}>
                    {c.aiGenerated ? '바쁜 시간 · 빈 시간만 보고 썼어요. 일정 제목은 읽지 않아요' : '규칙으로 정리한 플랜이에요'}
                </Text>
            </Animated.View>
        </ReportShell>
    );
}

/** 하루 한 줄. 누르면 펼쳐져 팁과 할 일이 보인다 */
function DayRow({ d, first, open, onToggle, done, onCheck }: {
    d: ReportPlanDay;
    first: boolean;
    open: boolean;
    onToggle: () => void;
    done: Record<string, boolean>;
    onCheck: (id: string) => void;
}) {
    const lv = LEVEL[d.level];
    const r = useSharedValue(open ? 1 : 0);
    useEffect(() => {
        r.value = withSpring(open ? 1 : 0, Spring.snappy);
    }, [open, r]);
    const chev = useAnimatedStyle(() => ({ transform: [{ rotate: `${r.value * 180}deg` }] }));

    return (
        <Animated.View layout={LinearTransition.springify().damping(20)} style={!first && cal.divider}>
            <Press
                scale={0.985}
                haptic="select"
                onPress={onToggle}
                style={cal.dayHead}
                accessibilityState={{ expanded: open }}
                accessibilityLabel={`${dateKo(d.date)} ${d.day}요일, ${d.level}`}
            >
                <View style={cal.dayDot}>
                    <Text style={cal.dayDotText}>{d.day}</Text>
                </View>
                <View style={cal.flex}>
                    <Text style={cal.dayDate}>{dateKo(d.date)}</Text>
                    {!!d.focus && <Text style={cal.dayFocus} numberOfLines={1}>{d.focus}</Text>}
                </View>
                <View style={[cal.pill, { backgroundColor: lv.bg }]}>
                    <Text style={[cal.pillText, { color: lv.color }]}>{d.level}</Text>
                </View>
                <Animated.View style={chev}>
                    <Ionicons name="chevron-down" size={16} color={V4.ink3} />
                </Animated.View>
            </Press>
            {open && (
                <Animated.View entering={FadeInDown.duration(220)} style={cal.dayBody}>
                    {!!d.tip && <Text style={cal.tip}>{d.tip}</Text>}
                    <Text style={cal.busy}>
                        개인 일정 {hours(d.busyMinutes)}{d.freeWindow ? ` · 빈 시간 ${d.freeWindow.replace('-', '–')}` : ''}
                    </Text>
                    {d.actions.map((a, i) => (
                        <CheckRow
                            key={`${a}-${i}`}
                            first={false}
                            text={a}
                            done={!!done[`${d.date}:${i}`]}
                            onToggle={() => onCheck(`${d.date}:${i}`)}
                        />
                    ))}
                </Animated.View>
            )}
        </Animated.View>
    );
}

const cal = StyleSheet.create({
    flex: { flex: 1 },
    head: { paddingHorizontal: 4, paddingTop: 8, paddingBottom: 2, gap: 6 },
    eyebrow: { ...T.bodyB, fontSize: 13, color: V4.ink2 },
    title: { ...T.title, color: V4.ink },
    stats: { flexDirection: 'row', gap: 8 },
    rxTitle: { ...T.h, fontFamily: 'WantedSans-Bold', fontSize: 18, lineHeight: 25, color: V4.ink },
    body: { ...T.body, color: V4.ink2 },
    planCard: { paddingBottom: 8 },
    sec: { ...T.h, fontFamily: 'WantedSans-Bold', color: V4.ink, marginBottom: 6 },
    divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: V4.line },
    dayHead: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 60 },
    dayDot: {
        width: 28, height: 28, borderRadius: 14, backgroundColor: V4.red,
        alignItems: 'center', justifyContent: 'center',
    },
    dayDotText: { ...T.caption, fontSize: 12, color: V4.onRed },
    dayDate: { ...T.bodyB, color: V4.ink },
    dayFocus: { ...T.small, color: V4.ink3, marginTop: 1 },
    pill: { borderRadius: R4.full, paddingHorizontal: 10, paddingVertical: 4 },
    pillText: { ...T.caption, fontSize: 12 },
    dayBody: { paddingBottom: 8, gap: 2 },
    tip: { ...T.body, fontSize: 13.5, color: V4.ink2 },
    busy: { ...T.small, color: V4.ink3, marginBottom: 4 },
    more: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
    moreText: { ...T.bodyB, fontSize: 13, color: V4.ink },
    source: { ...T.caption, color: V4.ink3, textAlign: 'center', marginTop: 4 },
});
