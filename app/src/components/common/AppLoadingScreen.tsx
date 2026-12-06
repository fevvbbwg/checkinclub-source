import React, { useEffect, useRef, useState } from 'react';
import { LayoutChangeEvent, StyleSheet, Text, View } from 'react-native';
import Animated, {
    Easing,
    useAnimatedStyle,
    useReducedMotion,
    useSharedValue,
    withDelay,
    withRepeat,
    withSpring,
    withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';
import Aura from '@components/v4/Aura';
import AuthMark from '@components/ui/auth/AuthMark';
import Kart from '@components/race/Kart';
import CheckerFlag from '@components/race/CheckerFlag';
import { IndeterminateBar } from '@components/v4/state/InlineSpinner';
import { RACERS } from '@components/supervisor/config';
import { Ease, F, Spring, T, V4 } from '@/constants/v4';

// 로그인 전에도 뜨는 화면이라 '내 감독관' 대신 일반 레이서가 탄다
const RACER = RACERS[0];
const WORD = [...'CheckIn'].map((c) => ({ c, red: true })).concat([...'Club'].map((c) => ({ c, red: false })));
const LETTER_GAP = 55;
/** 글자가 다 나타나는 데 걸리는 시간 — 이보다 먼저 끝내면 이름이 반쯤 찍힌 채 넘어간다 */
const INTRO_MS = 380 + WORD.length * LETTER_GAP + 260;

/**
 * 앱 전체 로딩.
 * - splash: 앱을 처음 열 때. 체크 배지가 뜨고 이름이 한 글자씩 찍히고, 바닥 트랙에서 카트가 결승 깃발로 달린다.
 *   카트는 실제 준비가 끝날 때까지 깃발 앞에서 기다렸다가, ready 가 되면 깃발을 지나며 onFinish 를 부른다.
 * - loading(기본): 진행률을 알 수 없는 기다림. 카트가 제자리에서 달리고 문구가 돌아간다.
 */
export default function AppLoadingScreen({
    variant = 'loading',
    ready = false,
    onFinish,
}: {
    variant?: 'splash' | 'loading';
    /** splash 에서 다음 화면으로 넘어갈 준비가 끝났는지 */
    ready?: boolean;
    /** splash 의 카트가 깃발에 닿은 뒤 */
    onFinish?: () => void;
} = {}) {
    if (variant === 'splash') return <Splash ready={ready} onFinish={onFinish} />;
    return <Loading />;
}

// ───────────────────────────── 스플래시

function Splash({ ready, onFinish }: { ready: boolean; onFinish?: () => void }) {
    const insets = useSafeAreaInsets();
    const reduced = useReducedMotion();
    const mark = useSharedValue(reduced ? 1 : 0);
    const tag = useSharedValue(reduced ? 1 : 0);
    const drive = useSharedValue(0);
    const [introDone, setIntroDone] = useState(reduced);
    const [trackW, setTrackW] = useState(0);
    const finished = useRef(false);
    const finishRef = useRef(onFinish);
    finishRef.current = onFinish;

    useEffect(() => {
        if (reduced) return;
        mark.value = withSpring(1, Spring.bouncy);
        tag.value = withDelay(380 + WORD.length * LETTER_GAP, withTiming(1, { duration: 380, easing: Ease.out }));
        // 준비가 끝날 때까지 깃발 앞으로 천천히 다가간다 — 끝에 닿지 않는다
        drive.value = withTiming(0.84, { duration: 2600, easing: Easing.out(Easing.cubic) });
        const t = setTimeout(() => setIntroDone(true), INTRO_MS);
        return () => clearTimeout(t);
    }, [reduced, mark, tag, drive]);

    useEffect(() => {
        if (!ready || !introDone || finished.current) return;
        finished.current = true;
        const done = () => finishRef.current?.();
        if (reduced) {
            done();
            return;
        }
        drive.value = withTiming(1, { duration: 420, easing: Ease.out }, (ok) => {
            if (ok) scheduleOnRN(done);
        });
    }, [ready, introDone, reduced, drive]);

    const markStyle = useAnimatedStyle(() => ({
        opacity: Math.min(1, mark.value * 1.6),
        transform: [{ scale: 0.6 + 0.4 * mark.value }],
    }));
    const tagStyle = useAnimatedStyle(() => ({
        opacity: tag.value,
        transform: [{ translateY: 8 * (1 - tag.value) }],
    }));

    const KART_W = 72;
    const run = Math.max(0, trackW - KART_W - 22);
    const kartStyle = useAnimatedStyle(() => ({ transform: [{ translateX: run * drive.value }] }));
    const fillStyle = useAnimatedStyle(() => ({ width: run * drive.value + KART_W * 0.4 }));
    const onTrack = (e: LayoutChangeEvent) => setTrackW(e.nativeEvent.layout.width);

    return (
        <View style={styles.root} accessibilityLabel="체크인클럽을 여는 중">
            <Aura height={460} />

            <View style={styles.hero}>
                <Animated.View style={[styles.markWrap, markStyle]}>
                    <Glow size={300} />
                    <AuthMark size={200} hero />
                </Animated.View>

                <View style={styles.wordRow} accessibilityLabel="CheckInClub">
                    {WORD.map((l, i) => (
                        <Letter key={i} ch={l.c} red={l.red} delay={380 + i * LETTER_GAP} reduced={reduced} />
                    ))}
                </View>
                <Animated.Text style={[styles.tagline, tagStyle]}>AI 감독관이 목표 달성까지 함께 달려요!</Animated.Text>
            </View>

            <View style={[styles.trackWrap, { bottom: insets.bottom + 56 }]} onLayout={onTrack}>
                <View style={styles.trackLine} />
                <Animated.View style={[styles.trackFill, fillStyle]} />
                <Animated.View style={[styles.kart, { width: KART_W }, kartStyle]}>
                    <Kart driver={RACER} level={1} width={KART_W} still={reduced} />
                </Animated.View>
                <CheckerFlag size={26} style={styles.flag} />
            </View>
        </View>
    );
}

function Letter({ ch, red, delay, reduced }: { ch: string; red: boolean; delay: number; reduced: boolean }) {
    const t = useSharedValue(reduced ? 1 : 0);
    useEffect(() => {
        if (reduced) return;
        t.value = withDelay(delay, withSpring(1, Spring.bouncy));
    }, [delay, reduced, t]);
    const s = useAnimatedStyle(() => ({
        opacity: Math.min(1, t.value * 1.4),
        transform: [{ translateY: 14 * (1 - t.value) }, { scale: 0.8 + 0.2 * t.value }],
    }));
    return <Animated.Text style={[styles.letter, { color: red ? V4.red : V4.ink }, s]}>{ch}</Animated.Text>;
}

/** 배지 뒤로 번지는 연한 빛 */
function Glow({ size }: { size: number }) {
    return (
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.glow]}>
            <Svg width={size} height={size}>
                <Defs>
                    <RadialGradient id="splashGlow" cx="50%" cy="50%" r="50%">
                        <Stop offset="0" stopColor={V4.red} stopOpacity={0.2} />
                        <Stop offset="0.55" stopColor={V4.coral} stopOpacity={0.08} />
                        <Stop offset="1" stopColor={V4.coral} stopOpacity={0} />
                    </RadialGradient>
                </Defs>
                <Circle cx={size / 2} cy={size / 2} r={size / 2} fill="url(#splashGlow)" />
            </Svg>
        </View>
    );
}

// ───────────────────────────── 기본 로딩

const STEPS = ['오늘 할 일을 챙기는 중', '목표를 불러오는 중', '감독관을 깨우는 중'];

function Loading() {
    const reduced = useReducedMotion();
    const pop = useSharedValue(reduced ? 1 : 0);
    const flow = useSharedValue(0);
    const [step, setStep] = useState(0);

    useEffect(() => {
        const id = setInterval(() => setStep((s) => (s + 1) % STEPS.length), 1800);
        if (reduced) return () => clearInterval(id);
        pop.value = withSpring(1, Spring.bouncy);
        flow.value = withRepeat(withTiming(1, { duration: 520, easing: Easing.linear }), -1, false);
        return () => clearInterval(id);
    }, [reduced, pop, flow]);

    const kartStyle = useAnimatedStyle(() => ({
        opacity: Math.min(1, pop.value * 1.6),
        transform: [{ scale: 0.6 + 0.4 * pop.value }],
    }));
    const roadStyle = useAnimatedStyle(() => ({ transform: [{ translateX: -48 * flow.value }] }));
    const speed = useAnimatedStyle(() => ({ transform: [{ translateX: -120 * flow.value }], opacity: 1 - flow.value }));

    return (
        <View style={styles.root} accessibilityRole="progressbar" accessibilityLabel="달릴 준비 중이에요">
            <Aura height={420} />
            <View style={styles.loadingBody}>
                <View style={styles.scene}>
                    {!reduced && (
                        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, speed]}>
                            <View style={[styles.speedLine, { top: 30, left: 210, width: 46 }]} />
                            <View style={[styles.speedLine, { top: 64, left: 260, width: 40 }]} />
                            <View style={[styles.speedLine, { top: 46, left: 10, width: 44 }]} />
                        </Animated.View>
                    )}
                    <Animated.View style={kartStyle}>
                        <Kart driver={RACER} level={1} width={170} still={reduced} />
                    </Animated.View>
                    <View style={styles.road}>
                        <Animated.View style={[styles.roadDashes, roadStyle]}>
                            {Array.from({ length: 10 }).map((_, i) => <View key={i} style={styles.roadDash} />)}
                        </Animated.View>
                    </View>
                </View>

                <Text style={styles.loadingTitle}>달릴 준비 중이에요</Text>
                <View style={styles.stepBox}>
                    <Text key={step} style={styles.loadingSub}>{STEPS[step]}</Text>
                </View>
                <IndeterminateBar height={5} style={styles.loadingBar} />
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    root: { flex: 1, backgroundColor: V4.page, overflow: 'hidden' },

    hero: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 60 },
    markWrap: { width: 200, height: 200, alignItems: 'center', justifyContent: 'center', marginBottom: 18 },
    glow: { left: -50, top: -50, right: -50, bottom: -50, alignItems: 'center', justifyContent: 'center' },
    wordRow: { flexDirection: 'row' },
    letter: { fontFamily: F.bold, fontSize: 40, lineHeight: 48, letterSpacing: -1.2 },
    tagline: { ...T.body, color: V4.ink2, marginTop: 10 },

    trackWrap: { position: 'absolute', left: 36, right: 36, height: 56, justifyContent: 'flex-end' },
    trackLine: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 3, borderRadius: 2, backgroundColor: V4.surface2 },
    trackFill: { position: 'absolute', left: 0, bottom: 0, height: 3, borderRadius: 2, backgroundColor: V4.red },
    kart: { position: 'absolute', left: 0, bottom: -2 },
    flag: { position: 'absolute', right: -4, bottom: -2 },

    loadingBody: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 40 },
    scene: { width: 300, alignItems: 'center', marginBottom: 26 },
    speedLine: { position: 'absolute', height: 3, borderRadius: 2, backgroundColor: V4.coral, opacity: 0.6 },
    road: { width: 300, height: 4, overflow: 'hidden', marginTop: -2 },
    roadDashes: { flexDirection: 'row' },
    roadDash: { width: 22, height: 4, borderRadius: 2, marginRight: 26, backgroundColor: V4.ink3 },
    loadingTitle: { ...T.title, color: V4.ink, textAlign: 'center' },
    stepBox: { height: 22, marginTop: 8 },
    loadingSub: { ...T.body, color: V4.ink2, textAlign: 'center' },
    loadingBar: { width: 190, alignSelf: 'center', marginTop: 26 },
});
