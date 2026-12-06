import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Dimensions, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
    Easing,
    FadeIn,
    FadeInDown,
    ZoomIn,
    useAnimatedStyle,
    useSharedValue,
    withDelay,
    withRepeat,
    withSequence,
    withSpring,
    withTiming,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';

import Button from '@components/v4/Button';
import Progress from '@components/v4/Progress';
import StreamText from '@components/v4/StreamText';
import { haptic } from '@components/v4/Press';
import Supervisor from '@components/supervisor/Supervisor';
import CarEvolution from '@components/race/CarEvolution';
import { useSupervisor } from '@/context/SupervisorContext';
import { VEHICLE_LEVELS } from '@/constants/vehicle';
import { Ease, R4, S4, Spring, T, V4 } from '@/constants/v4';
import { cleanFeedback } from './recordKit';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

interface Props {
    visible: boolean;
    onClose: () => void;
    aiFeedback?: string;
    currentStreak?: number;
    distanceEarned?: number;
    expGained?: number;
    isVehicleUpgraded?: boolean;
    newVehicleLevel?: number;
    newVehicleName?: string;
    /** 0 이면 오늘 몫을 다 끝낸 것 — 축하를 한 단계 키운다 */
    remainingTodayTasks?: number;
    /** 캘린더가 꽉 찬 날 — 워밍업만으로 오늘 몫이 채워졌다 */
    paceDown?: boolean;
    goalCompletionRate?: number;
    actionTitle?: string;
    /** 누적 경험치 — 있으면 다음 진화까지 남은 양을 보여 준다 */
    totalExp?: number;
    /** 있으면 'AI 피드백 자세히'로 이어진다 */
    checkInId?: number;
    /** 오늘 끝낸 수 · 전체 수 — 있으면 오늘 진행 막대를 그린다 */
    todayDone?: number;
    todayTotal?: number;
    /** 다른 화면으로 떠날 때 부른다. 없으면 onClose 를 쓴다 — 이어서 체크인하는 흐름이 다음 할 일을 열지 않도록 */
    onLeave?: () => void;
}

/** 입력창 버튼이 오므라든 동그라미와 같은 크기 · 같은 자리 */
const SEED = 56;
const { width: SW, height: SH } = Dimensions.get('window');
// 빨간 띠 위에서 튀므로 흰빛 · 살구빛으로
const SPARKS = [V4.onRed, '#FFD3C2', V4.onRed, '#FFE2A8', V4.onRed, '#FFD3C2', V4.onRed, '#FFE2A8', V4.onRed, '#FFD3C2'];
const CONFETTI = [V4.red, V4.coral, V4.rose, '#FFC94D', V4.ink, '#FFFFFF'];
const STREAK_MILESTONES = [3, 7, 14, 21, 30, 50, 100, 200, 365];

/**
 * 축하의 크기. 모든 체크인이 빨간 화면에 큰 글씨로 찍히되, 오래 머무는 시간과 장식으로 차이를 둔다 —
 * 평소엔 짧게, 오늘 몫 완주 · 연속 기록 고비엔 색종이까지, 차량 진화 · 목표 완주엔 가장 길고 많이.
 */
type Tier = 'normal' | 'big' | 'legend';

interface Moment {
    tier: Tier;
    title: string;
    sub: string;
    icon: IconName;
}

function momentOf(p: Props): Moment {
    const streak = p.currentStreak ?? 0;
    if (p.isVehicleUpgraded) {
        return { tier: 'legend', title: '차량 진화!', sub: `LV ${p.newVehicleLevel} · ${p.newVehicleName ?? ''}`, icon: 'car-sport' };
    }
    if ((p.goalCompletionRate ?? 0) >= 100) {
        return { tier: 'legend', title: '목표 완주!', sub: '결승선을 통과했어요', icon: 'trophy' };
    }
    if (STREAK_MILESTONES.includes(streak)) {
        return { tier: 'big', title: `${streak}일 연속!`, sub: '흐름이 완전히 붙었어요', icon: 'flame' };
    }
    if (p.remainingTodayTasks === 0) {
        const sub = p.paceDown ? '바쁜 날이라 워밍업만으로 충분해요' : '오늘 할 일을 전부 끝냈어요';
        return { tier: 'big', title: '오늘 몫 완주!', sub, icon: 'flag' };
    }
    const left = p.remainingTodayTasks;
    return {
        tier: 'normal',
        title: '체크인 완료!',
        sub: left != null && left > 0 ? `오늘 ${left}개 남았어요` : '오늘도 한 칸 전진했어요',
        icon: 'checkmark',
    };
}

/** 빨간 원이 화면을 덮고 있는 시간 — 큰 순간일수록 빨간 화면에서 한 번 더 외친다 */
const HOLD: Record<Tier, number> = { normal: 850, big: 1150, legend: 1500 };

// ───────────────────────────── 1. 버튼 자리에서 터지는 빨간 원

/**
 * Strava 의 완료 전환처럼, 방금 누른 버튼 자리에서 빨간 원이 화면 끝까지 퍼진다.
 * 큰 순간엔 빨간 화면 위에 큰 글씨가 한 번 찍히고, 원이 위로 걷히며 결과가 드러난다.
 */
function Burst({ bottom, moment, hold, done }: { bottom: number; moment: Moment; hold: number; done: boolean }) {
    const grow = useSharedValue(0);
    const lift = useSharedValue(0);
    const radius = Math.hypot(SW / 2, SH - bottom - SEED / 2);
    const reach = (radius * 2) / SEED;
    // 원의 아래 끝까지 화면 위로 빠져나가야 한다 — 원 중심 높이 + 반지름
    const liftBy = SH - bottom - SEED / 2 + radius + 40;
    const loud = moment.tier !== 'normal';

    useEffect(() => {
        haptic('medium');
        grow.value = withTiming(1, { duration: 500, easing: Ease.out });
        // 빨간 화면이 다 찬 순간 쿵 — 큰 순간엔 한 번 더
        const a = setTimeout(() => haptic('success'), 500);
        const b = loud ? setTimeout(() => haptic('medium'), 740) : undefined;
        return () => { clearTimeout(a); if (b) clearTimeout(b); };
    }, [grow, loud]);

    // 다 보여줬거나 사용자가 눌러서 건너뛰면 걷힌다
    useEffect(() => {
        const t = setTimeout(() => {
            lift.value = withTiming(1, { duration: 500, easing: Ease.out });
        }, done ? 0 : hold);
        return () => clearTimeout(t);
    }, [done, hold, lift, loud]);

    const circle = useAnimatedStyle(() => ({
        transform: [
            { translateY: -liftBy * lift.value },
            { scale: 1 + (reach - 1) * grow.value },
        ],
    }));
    const mark = useAnimatedStyle(() => ({
        opacity: 1 - Math.min(1, grow.value * 1.6),
    }));
    const shout = useAnimatedStyle(() => ({
        opacity: 1 - lift.value,
        transform: [{ translateY: -SH * 0.6 * lift.value }],
    }));

    return (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <Animated.View style={[styles.seed, { bottom }, circle]} />
            <Animated.View style={[styles.seedMark, { bottom }, mark]}>
                <Ionicons name="checkmark" size={28} color={V4.onRed} />
            </Animated.View>

            <Animated.View style={[styles.shout, shout]}>
                <Animated.View entering={ZoomIn.delay(300).springify().damping(9).stiffness(220)} style={styles.shoutIcon}>
                    <Ionicons name={moment.icon} size={64} color={V4.red} />
                </Animated.View>
                <Animated.Text entering={FadeInDown.delay(400).springify().damping(12)} style={styles.shoutTitle}>
                    {moment.title}
                </Animated.Text>
                <Animated.Text entering={FadeIn.delay(520)} style={styles.shoutSub}>
                    {moment.sub}
                </Animated.Text>
            </Animated.View>
        </View>
    );
}

// ───────────────────────────── 2. 결과 화면의 장식

/** 체크가 터질 때 바깥으로 퍼지는 고리. 두 번 겹쳐서 파동처럼 */
function Ripple({ delay, size }: { delay: number; size: number }) {
    const t = useSharedValue(0);
    useEffect(() => {
        t.value = withDelay(delay, withTiming(1, { duration: 1000, easing: Ease.out }));
    }, [t, delay]);
    const style = useAnimatedStyle(() => ({
        opacity: 0.5 * (1 - t.value),
        transform: [{ scale: 1 + 1.4 * t.value }],
    }));
    return <Animated.View pointerEvents="none" style={[styles.ripple, { width: size, height: size, borderRadius: size / 2 }, style]} />;
}

/** 감독관 둘레로 튀어 나갔다가 사라지는 작은 점 */
function Spark({ i, color, dist }: { i: number; color: string; dist: number }) {
    const t = useSharedValue(0);
    const angle = (Math.PI * 2 * i) / SPARKS.length - Math.PI / 2;
    const d = dist + (i % 2) * 22;

    useEffect(() => {
        t.value = withDelay(120, withSpring(1, { damping: 16, stiffness: 120 }));
    }, [t]);

    const style = useAnimatedStyle(() => ({
        opacity: t.value < 0.75 ? 1 : Math.max(0, (1 - t.value) * 4),
        transform: [
            { translateX: Math.cos(angle) * d * t.value },
            { translateY: Math.sin(angle) * d * t.value },
            { scale: 1 - 0.5 * t.value },
        ],
    }));

    return <Animated.View pointerEvents="none" style={[styles.spark, { backgroundColor: color }, style]} />;
}

/** 위에서 쏟아지는 색종이 — 큰 순간에만 */
function Confetti({ count }: { count: number }) {
    const pieces = useMemo(
        () => Array.from({ length: count }, (_, i) => ({
            x: Math.random() * SW,
            drift: (Math.random() - 0.5) * 120,
            delay: Math.random() * 500,
            duration: 1800 + Math.random() * 1400,
            spin: (Math.random() > 0.5 ? 1 : -1) * (360 + Math.random() * 540),
            w: 6 + Math.random() * 6,
            h: 10 + Math.random() * 8,
            color: CONFETTI[i % CONFETTI.length],
        })),
        [count]
    );
    return (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            {pieces.map((p, i) => <Piece key={i} {...p} />)}
        </View>
    );
}

function Piece({ x, drift, delay, duration, spin, w, h, color }: {
    x: number; drift: number; delay: number; duration: number; spin: number; w: number; h: number; color: string;
}) {
    const t = useSharedValue(0);
    useEffect(() => {
        t.value = withDelay(delay, withTiming(1, { duration, easing: Easing.in(Easing.quad) }));
    }, [t, delay, duration]);
    const style = useAnimatedStyle(() => ({
        opacity: t.value > 0.85 ? (1 - t.value) / 0.15 : 1,
        transform: [
            { translateX: x + drift * t.value },
            { translateY: -40 + (SH + 80) * t.value },
            { rotate: `${spin * t.value}deg` },
            { rotateX: `${spin * 0.6 * t.value}deg` },
        ],
    }));
    return (
        <Animated.View
            style={[{ position: 'absolute', top: 0, left: 0, width: w, height: h, borderRadius: 2, backgroundColor: color }, style]}
        />
    );
}

/** 0 에서 목표 숫자까지 빠르게 올라간다 — Strava 의 기록 요약처럼 */
function CountUp({ to, prefix = '', delay = 0, style }: { to: number; prefix?: string; delay?: number; style?: any }) {
    const [n, setN] = useState(0);
    const raf = useRef<number | null>(null);
    useEffect(() => {
        const start = Date.now() + delay;
        const dur = Math.min(1200, 500 + to * 25);
        const tick = () => {
            const k = Math.min(1, Math.max(0, (Date.now() - start) / dur));
            const eased = 1 - Math.pow(1 - k, 3);
            setN(Math.round(to * eased));
            if (k < 1) raf.current = requestAnimationFrame(tick);
        };
        raf.current = requestAnimationFrame(tick);
        return () => { if (raf.current) cancelAnimationFrame(raf.current); };
    }, [to, delay]);
    return <Text style={style}>{prefix}{n}</Text>;
}


/** 감독관이 체크를 받아 들고 깡충 — 큰 순간엔 더 높이, 계속 들썩인다 */
function Hero({ tier }: { tier: Tier }) {
    const { supervisor } = useSupervisor();
    const s = useSharedValue(0);
    const y = useSharedValue(0);
    const loud = tier !== 'normal';
    const size = tier === 'legend' ? 112 : loud ? 104 : 92;

    useEffect(() => {
        s.value = withSequence(withSpring(1.15, Spring.bouncy), withSpring(1, Spring.gentle));
        if (loud) {
            y.value = withDelay(500, withRepeat(withSequence(
                withTiming(-14, { duration: 260, easing: Ease.out }),
                withTiming(0, { duration: 300, easing: Easing.bounce }),
            ), 3));
        }
        haptic('success');
    }, [s, y, loud]);

    const style = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }, { scale: s.value }] }));

    return (
        <View style={[styles.heroWrap, { height: size + 16 }]}>
            <Ripple delay={60} size={size * 0.8} />
            <Ripple delay={280} size={size * 0.8} />
            {loud && <Ripple delay={500} size={size * 0.8} />}
            {SPARKS.map((c, i) => <Spark key={i} i={i} color={c} dist={size * 0.62} />)}
            <Animated.View style={style}>
                <Supervisor config={supervisor} size={size} mood="cheer" glow={1} interactive={false} />
            </Animated.View>
        </View>
    );
}

/** 빨강에서 장미 · 연보라로 번지는 머리 띠. 오른쪽 위엔 산호빛이 한 덩이 */
function Band({ height }: { height: number }) {
    return (
        <View pointerEvents="none" style={[styles.band, { height }]}>
            <Svg width="100%" height="100%">
                <Defs>
                    <LinearGradient id="ciBand" x1="0" y1="0" x2="0.35" y2="1">
                        <Stop offset="0" stopColor={V4.redDeep} />
                        <Stop offset="0.5" stopColor={V4.rose} />
                        <Stop offset="1" stopColor={V4.lavender} />
                    </LinearGradient>
                    <RadialGradient id="ciGlow" cx="0.92" cy="0.08" r="0.6">
                        <Stop offset="0" stopColor={V4.coral} stopOpacity={0.95} />
                        <Stop offset="1" stopColor={V4.coral} stopOpacity={0} />
                    </RadialGradient>
                </Defs>
                <Rect width="100%" height="100%" fill="url(#ciBand)" />
                <Rect width="100%" height="100%" fill="url(#ciGlow)" />
            </Svg>
        </View>
    );
}

/** 현재 누적 경험치로 다음 차까지 얼마나 남았는지 */
function nextEvolution(totalExp: number) {
    let cur = VEHICLE_LEVELS[0];
    for (const lv of VEHICLE_LEVELS) if (totalExp >= lv.requiredExp) cur = lv;
    const next = VEHICLE_LEVELS.find((lv) => lv.level === cur.level + 1);
    if (!next) return null;
    const span = next.requiredExp - cur.requiredExp;
    return { next, left: next.requiredExp - totalExp, pct: ((totalExp - cur.requiredExp) / span) * 100 };
}

function Tile({ icon, value, prefix, suffix, label, delay }: {
    icon: IconName; value: number; prefix?: string; suffix?: string; label: string; delay: number;
}) {
    return (
        <View style={[styles.tile, S4.card]}>
            <Ionicons name={icon} size={18} color={V4.red} />
            <View style={styles.tileRow}>
                <CountUp to={value} prefix={prefix} delay={delay} style={styles.tileNum} />
                {!!suffix && <Text style={styles.tileNum}>{suffix}</Text>}
            </View>
            <Text style={styles.tileLabel}>{label}</Text>
        </View>
    );
}

// ───────────────────────────── 화면

/**
 * 체크인 직후 결과. 버튼 자리에서 빨간 원이 퍼져 화면을 덮고,
 * 걷히면 빨간 띠 위에서 감독관이 깡충 · 숫자가 0 에서 올라오고 · AI 한마디가 흘러나온다.
 * 어디든 누르면 인트로를 건너뛴다.
 */
export default function CheckInResultModal(props: Props) {
    const { visible, onClose } = props;
    return (
        <Modal visible={visible} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
            {visible && <Result {...props} />}
        </Modal>
    );
}

function Result(props: Props) {
    const { onClose, aiFeedback, currentStreak, distanceEarned, expGained, isVehicleUpgraded,
        newVehicleLevel, newVehicleName, goalCompletionRate, actionTitle, totalExp, checkInId,
        remainingTodayTasks, paceDown, todayDone, todayTotal } = props;
    const insets = useSafeAreaInsets();
    const { supervisor } = useSupervisor();
    // 입력창 하단 버튼의 세로 중심과 맞춘다 (푸터 위 여백 12 + 안전 영역)
    const seedBottom = Math.max(insets.bottom, 16);
    const moment = useMemo(() => momentOf(props), [props]);
    const hold = HOLD[moment.tier];
    const loud = moment.tier !== 'normal';
    const advice = cleanFeedback(aiFeedback);
    const evo = totalExp != null ? nextEvolution(totalExp) : null;
    const left = remainingTodayTasks;
    const hasTotal = todayTotal != null && todayTotal > 0 && todayDone != null;

    const [phase, setPhase] = useState<'intro' | 'result'>('intro');
    const [skipped, setSkipped] = useState(false);

    useEffect(() => {
        const t = setTimeout(() => setPhase('result'), hold - 60);
        return () => clearTimeout(t);
    }, [hold]);

    const skip = () => {
        if (phase === 'intro') {
            setSkipped(true);
            setPhase('result');
        }
    };

    const leave = props.onLeave ?? onClose;
    const openDetail = () => {
        leave();
        router.push(`/checkin/feedback?checkInId=${checkInId}` as any);
    };
    const finishToday = () => {
        leave();
        router.navigate('/main/MainScreen' as any);
    };

    const rise = (i: number) => FadeInDown.delay(180 + i * 90).springify().damping(16).stiffness(170);
    const bandH = insets.top + 316;
    const headline = loud ? moment.title : '오늘도 한 칸\n전진했어요';
    const sub = loud ? moment.sub : actionTitle;

    return (
        <Pressable style={styles.root} onPress={skip}>
            {phase === 'result' && (
                <>
                    <Animated.View entering={FadeIn.duration(240)} style={[StyleSheet.absoluteFill, styles.bg]} />

                    <ScrollView
                        style={styles.flex}
                        contentContainerStyle={[styles.scroll, { paddingBottom: 24 }]}
                        showsVerticalScrollIndicator={false}
                    >
                        <Animated.View entering={FadeIn.duration(320)}>
                            <Band height={bandH} />
                            <View style={[styles.bandBody, { paddingTop: insets.top + 28, height: bandH }]}>
                                <Animated.Text entering={rise(0)} style={styles.eyebrow}>
                                    {moment.tier === 'legend' ? 'Level up' : 'Well done'}
                                </Animated.Text>
                                <Animated.Text entering={rise(0)} style={styles.title}>{headline}</Animated.Text>
                                {!!sub && (
                                    <Animated.Text entering={rise(1)} style={styles.sub} numberOfLines={1}>{sub}</Animated.Text>
                                )}
                                <Hero tier={moment.tier} />
                            </View>
                        </Animated.View>

                        <View style={styles.body}>
                            <Animated.View entering={rise(1)} style={styles.tiles}>
                                <Tile icon="flame" value={currentStreak ?? 0} suffix="일" label="연속" delay={300} />
                                <Tile icon="car-sport" value={distanceEarned ?? 0} prefix="+" label="거리" delay={420} />
                                {goalCompletionRate != null ? (
                                    <Tile icon="locate" value={Math.round(goalCompletionRate)} suffix="%" label="목표 진행" delay={540} />
                                ) : (
                                    <Tile icon="star" value={expGained ?? 0} prefix="+" label="EXP" delay={540} />
                                )}
                            </Animated.View>

                            {left != null && (
                                <Animated.View entering={rise(2)} style={[styles.card, S4.card]}>
                                    <View style={styles.cardHead}>
                                        <Ionicons name="sunny" size={18} color={V4.coral} />
                                        <Text style={styles.cardTitle}>오늘 진행</Text>
                                        {hasTotal && <Text style={styles.cardValue}>{todayDone} / {todayTotal}</Text>}
                                    </View>
                                    {hasTotal && <Progress percent={((todayDone ?? 0) / (todayTotal ?? 1)) * 100} height={8} delay={500} />}
                                    <View style={styles.pill}>
                                        <Text style={styles.pillText} numberOfLines={1}>
                                            {left === 0
                                                ? (paceDown ? '바쁜 날이라 워밍업만으로 충분해요' : '오늘 할 일을 전부 끝냈어요')
                                                : `${left}개 남았어요`}
                                        </Text>
                                        <Text style={styles.pillSide}>오늘</Text>
                                    </View>
                                </Animated.View>
                            )}

                            {((expGained ?? 0) > 0 || isVehicleUpgraded) && (
                                <Animated.View entering={rise(3)} style={[styles.card, S4.card]}>
                                    <View style={styles.cardHead}>
                                        <Ionicons name="flash" size={18} color="#FFB020" />
                                        <Text style={styles.cardTitle}>경험치</Text>
                                        <Text style={styles.cardValue}>+{expGained ?? 0} EXP</Text>
                                    </View>
                                    {evo && <Progress percent={evo.pct} height={8} delay={600} />}
                                    {evo ? (
                                        <Text style={styles.caption}>
                                            다음 진화까지 {evo.left.toLocaleString('ko-KR')} EXP · {evo.next.name} LV {evo.next.level}
                                        </Text>
                                    ) : totalExp != null ? (
                                        <Text style={styles.caption}>마지막 단계까지 왔어요</Text>
                                    ) : null}
                                    {isVehicleUpgraded && (
                                        <View style={styles.upgrade}>
                                            <CarEvolution level={newVehicleLevel ?? 1} width={170} delay={900} />
                                            <Text style={styles.upgradeLabel}>차량 진화 · LV {newVehicleLevel}</Text>
                                            <Text style={styles.upgradeName} numberOfLines={1}>{newVehicleName}(으)로 업그레이드됐어요</Text>
                                        </View>
                                    )}
                                </Animated.View>
                            )}

                            {!!advice && (
                                <Animated.View entering={rise(4)} style={[styles.card, styles.ai, S4.card]}>
                                    <View style={styles.aiHead}>
                                        <Supervisor config={supervisor} size={44} mood="happy" still interactive={false} />
                                        <View style={styles.flex}>
                                            <Text style={styles.aiLabel}>{supervisor.name} · AI 감독관</Text>
                                            <StreamText text={advice} style={styles.aiText} delay={700} maxDuration={1200} />
                                        </View>
                                    </View>
                                    {checkInId != null && (
                                        <Pressable onPress={openDetail} hitSlop={8} style={styles.aiMore}>
                                            <Text style={styles.aiMoreText}>피드백 자세히</Text>
                                        </Pressable>
                                    )}
                                </Animated.View>
                            )}
                        </View>
                    </ScrollView>

                    <Animated.View entering={rise(5)} style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
                        {left != null && left > 0 ? (
                            <>
                                <Button label="다음 할 일 이어서" onPress={onClose} />
                                <Button label="오늘은 여기까지" variant="secondary" onPress={finishToday} />
                            </>
                        ) : (
                            <Button label={loud ? '좋아요!' : '확인'} icon={loud ? 'happy-outline' : undefined} onPress={onClose} />
                        )}
                    </Animated.View>

                    {loud && <Confetti count={moment.tier === 'legend' ? 70 : 44} />}
                </>
            )}

            <Burst bottom={seedBottom} moment={moment} hold={hold} done={skipped} />
        </Pressable>
    );
}

const styles = StyleSheet.create({
    root: { flex: 1 },
    flex: { flex: 1 },
    bg: { backgroundColor: V4.page },
    scroll: { flexGrow: 1 },

    seed: {
        position: 'absolute', alignSelf: 'center',
        width: SEED, height: SEED, borderRadius: SEED / 2, backgroundColor: V4.red,
    },
    seedMark: {
        position: 'absolute', alignSelf: 'center',
        width: SEED, height: SEED, alignItems: 'center', justifyContent: 'center',
    },
    shout: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 },
    shoutIcon: {
        width: 116, height: 116, borderRadius: 58, backgroundColor: V4.onRed,
        alignItems: 'center', justifyContent: 'center',
    },
    shoutTitle: { ...T.hero, fontSize: 46, lineHeight: 54, color: V4.onRed, marginTop: 22, textAlign: 'center' },
    shoutSub: { ...T.h, color: V4.onRed, opacity: 0.9, marginTop: 8, textAlign: 'center' },

    band: {
        position: 'absolute', top: 0, left: 0, right: 0,
        borderBottomLeftRadius: R4.sheet, borderBottomRightRadius: R4.sheet, overflow: 'hidden',
    },
    bandBody: { alignItems: 'center', paddingHorizontal: 24 },
    eyebrow: { ...T.bodyB, color: V4.onRed, opacity: 0.92 },
    title: { ...T.hero, fontSize: 32, lineHeight: 40, color: V4.onRed, textAlign: 'center', marginTop: 8 },
    sub: { ...T.small, color: V4.onRed, opacity: 0.9, marginTop: 6, maxWidth: '90%' },

    heroWrap: { alignItems: 'center', justifyContent: 'center', alignSelf: 'stretch', marginTop: 8 },
    ripple: { position: 'absolute', borderWidth: 2, borderColor: V4.onRed },
    spark: { position: 'absolute', width: 9, height: 9, borderRadius: 5 },

    body: { paddingHorizontal: 18, gap: 12, marginTop: -44 },
    tiles: { flexDirection: 'row', gap: 10 },
    tile: {
        flex: 1, gap: 6, backgroundColor: V4.bg, borderRadius: R4.card, borderCurve: 'continuous',
        paddingHorizontal: 14, paddingVertical: 14,
    },
    tileRow: { flexDirection: 'row', alignItems: 'baseline' },
    tileNum: { ...T.num, fontSize: 22, lineHeight: 27, color: V4.ink, fontVariant: ['tabular-nums'] },
    tileLabel: { ...T.small, color: V4.ink2 },

    card: { backgroundColor: V4.bg, borderRadius: R4.card, borderCurve: 'continuous', padding: 18, gap: 12 },
    cardHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    cardTitle: { ...T.h, color: V4.ink, flex: 1 },
    cardValue: { ...T.h, fontSize: 17, color: V4.ink, fontVariant: ['tabular-nums'] },
    caption: { ...T.small, color: V4.ink2 },
    pill: {
        flexDirection: 'row', alignItems: 'center', gap: 8,
        backgroundColor: V4.surface, borderRadius: R4.md, paddingHorizontal: 14, paddingVertical: 11,
    },
    pillText: { ...T.small, color: V4.ink, flex: 1 },
    pillSide: { ...T.caption, color: V4.ink3 },

    upgrade: { alignItems: 'center', backgroundColor: V4.redSoft, borderRadius: R4.md, padding: 14 },
    upgradeLabel: { ...T.bodyB, color: V4.red },
    upgradeName: { ...T.small, color: V4.ink2, marginTop: 1 },

    ai: { backgroundColor: V4.redSoft },
    aiHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
    aiLabel: { ...T.caption, color: V4.red, marginBottom: 3 },
    aiText: { ...T.body, color: V4.ink },
    aiMore: { alignSelf: 'center', paddingVertical: 4 },
    aiMoreText: { ...T.btn, color: V4.ink },

    footer: { paddingHorizontal: 18, paddingTop: 10, gap: 8, backgroundColor: V4.page },
});
