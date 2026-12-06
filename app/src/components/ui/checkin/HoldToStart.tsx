import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StatusBar, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Canvas, Circle, LinearGradient, Path, RadialGradient, Rect, Skia, vec } from '@shopify/react-native-skia';
import Animated, {
    cancelAnimation,
    Easing,
    FadeIn,
    interpolate,
    useAnimatedStyle,
    useDerivedValue,
    useSharedValue,
    withRepeat,
    withSequence,
    withSpring,
    withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { Ionicons } from '@expo/vector-icons';
import Kart from '@components/race/Kart';
import { haptic } from '@components/v4/Press';
import { useSupervisor } from '@/context/SupervisorContext';
import { Spring, T, V4 } from '@/constants/v4';

const HOLD_MS = 1150;
const RING = 124;
const STROKE = 7;
const CAR = 210;
const INK = '#F7F5FB';
const SUB = 'rgba(247,245,251,0.62)';

const R = (RING - STROKE) / 2;
const C = RING / 2;
const ringPath = Skia.Path.MakeFromSVGString(`M${C} ${C - R}A${R} ${R} 0 1 1 ${C - 0.01} ${C - R}`)!;
const CORE = RING - 30;

const LINES = [{ top: 0.16, w: 54 }, { top: 0.38, w: 84 }, { top: 0.62, w: 40 }, { top: 0.82, w: 66 }];

/**
 * 체크인의 마지막 한 동작. 누르고 있는 동안 차가 힘을 모으고, 끝까지 누르면 튀어 나간다.
 * 중간에 떼면 아무것도 보내지 않고 되돌아간다.
 */
export default function HoldToStart({ eyebrow, title, level, streak, loading, onComplete, onClose }: {
    eyebrow?: string;
    title: string;
    level?: number;
    streak?: number;
    loading: boolean;
    onComplete: () => void;
    onClose: () => void;
}) {
    const insets = useSafeAreaInsets();
    const { width: W, height: H } = useWindowDimensions();
    const { supervisor } = useSupervisor();
    const [phase, setPhase] = useState<'idle' | 'holding' | 'cancelled' | 'sent'>('idle');
    const sentRef = useRef(false);

    const p = useSharedValue(0);
    const shake = useSharedValue(0);
    const launch = useSharedValue(0);
    const flow = useSharedValue(0);

    useEffect(() => {
        flow.value = withRepeat(withTiming(1, { duration: 520, easing: Easing.linear }), -1, false);
        return () => cancelAnimation(flow);
    }, [flow]);

    const finish = () => {
        if (sentRef.current) return;
        sentRef.current = true;
        setPhase('sent');
        haptic('success');
        cancelAnimation(shake);
        shake.value = 0;
        launch.value = withSequence(
            withTiming(1, { duration: 240, easing: Easing.in(Easing.quad) }),
            withTiming(-1, { duration: 0 }),
            withSpring(0, Spring.snappy),
        );
        onComplete();
    };

    const press = () => {
        if (sentRef.current || loading) return;
        setPhase('holding');
        haptic('light');
        shake.value = withRepeat(withSequence(withTiming(1, { duration: 40 }), withTiming(-1, { duration: 40 })), -1, true);
        p.value = withTiming(1, { duration: HOLD_MS * (1 - p.value), easing: Easing.linear }, (done) => {
            if (done) scheduleOnRN(finish);
        });
    };

    const release = () => {
        if (sentRef.current) return;
        cancelAnimation(shake);
        shake.value = withTiming(0, { duration: 80 });
        p.value = withTiming(0, { duration: 240, easing: Easing.bezier(0.23, 1, 0.32, 1) });
        setPhase(p.value > 0.02 ? 'cancelled' : 'idle');
    };

    // 전송에 실패하면 다시 누를 수 있게 되돌린다
    const wasLoading = useRef(false);
    useEffect(() => {
        if (wasLoading.current && !loading && sentRef.current) {
            sentRef.current = false;
            p.value = withTiming(0, { duration: 200 });
            setPhase('idle');
        }
        wasLoading.current = loading;
    }, [loading, p]);

    const ringEnd = useDerivedValue(() => p.value);
    const glow = useAnimatedStyle(() => ({ opacity: interpolate(p.value, [0, 1], [0.25, 1]) }));
    const carStyle = useAnimatedStyle(() => ({
        transform: [
            { translateX: launch.value * (W * 0.9) + shake.value * p.value * 1.6 },
            { translateY: -p.value * 2 },
            { scale: 1 + p.value * 0.05 },
        ],
    }));
    const button = useAnimatedStyle(() => ({ transform: [{ scale: 1 - p.value * 0.06 }] }));
    const linesStyle = useAnimatedStyle(() => ({
        opacity: p.value,
        transform: [{ translateX: -flow.value * 60 }],
    }));

    const headline = phase === 'sent'
        ? '체크인을 보내는 중이에요'
        : phase === 'cancelled'
            ? '끝까지 눌러야 출발해요'
            : '끝까지 누르면 출발해요';

    return (
        <Animated.View entering={FadeIn.duration(200)} style={styles.root}>
            <StatusBar barStyle="light-content" animated />
            <Canvas style={StyleSheet.absoluteFill}>
                <Rect x={0} y={0} width={W} height={H}>
                    <LinearGradient start={vec(0, 0)} end={vec(0, H)} colors={['#1C1838', '#120F24']} />
                </Rect>
            </Canvas>
            <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, glow]}>
                <Canvas style={StyleSheet.absoluteFill}>
                    <Circle cx={W / 2} cy={H * 0.68} r={W * 0.95}>
                        <RadialGradient c={vec(W / 2, H * 0.68)} r={W * 0.95} colors={['rgba(245,38,74,0.85)', 'rgba(245,38,74,0)']} />
                    </Circle>
                </Canvas>
            </Animated.View>

            <View style={[styles.bar, { paddingTop: insets.top + 6 }]}>
                <Pressable onPress={onClose} disabled={phase === 'sent'} hitSlop={10} style={styles.close} accessibilityRole="button" accessibilityLabel="입력으로 돌아가기">
                    <Ionicons name="chevron-back" size={22} color={INK} />
                </Pressable>
            </View>

            <View style={styles.head}>
                {!!eyebrow && <Text style={styles.eyebrow} numberOfLines={1}>{eyebrow}</Text>}
                <Text style={styles.title} numberOfLines={2}>{title}</Text>
                <Text style={styles.sub} accessibilityLiveRegion="polite">{headline}</Text>
            </View>

            <View style={styles.stage}>
                <Animated.View pointerEvents="none" style={[styles.lines, linesStyle]}>
                    {LINES.map((l) => <View key={l.top} style={[styles.line, { top: `${l.top * 100}%`, width: l.w, left: (l.top * 700) % W }]} />)}
                </Animated.View>
                <Animated.View style={carStyle}>
                    <Kart driver={supervisor} level={level} width={CAR} still={phase === 'idle' || phase === 'cancelled'} />
                </Animated.View>
                <View style={styles.road}>
                    {Array.from({ length: 12 }).map((_, i) => <View key={i} style={styles.dash} />)}
                </View>
                {streak != null && streak > 0 && (
                    <View style={styles.streak}>
                        <Text style={styles.streakValue}>{streak}일</Text>
                        <Text style={styles.streakLabel}>연속</Text>
                    </View>
                )}
            </View>

            <View style={[styles.foot, { paddingBottom: Math.max(insets.bottom, 16) + 8 }]}>
                <Pressable
                    onPressIn={press}
                    onPressOut={release}
                    disabled={phase === 'sent'}
                    accessibilityRole="button"
                    accessibilityLabel="길게 눌러 체크인"
                    accessibilityActions={[{ name: 'activate', label: '체크인' }]}
                    onAccessibilityAction={finish}
                >
                    <Animated.View style={[styles.ringWrap, button]}>
                        <Canvas style={StyleSheet.absoluteFill}>
                            <Path path={ringPath} style="stroke" strokeWidth={STROKE} strokeCap="round" color="rgba(255,255,255,0.16)" />
                            <Path path={ringPath} style="stroke" strokeWidth={STROKE} strokeCap="round" color="#FF9A7A" start={0} end={ringEnd} />
                            <Circle cx={C} cy={C} r={CORE / 2}>
                                <LinearGradient start={vec(C - CORE / 2, C - CORE / 2)} end={vec(C + CORE / 2, C + CORE / 2)} colors={[V4.coral, V4.red, V4.redDeep]} />
                            </Circle>
                        </Canvas>
                        <Ionicons name="checkmark" size={36} color="#FFFFFF" />
                    </Animated.View>
                </Pressable>
                <Text style={styles.hint}>{phase === 'sent' ? '잠시만요' : '길게 누르기'}</Text>
            </View>
        </Animated.View>
    );
}

const styles = StyleSheet.create({
    root: { ...StyleSheet.absoluteFill, backgroundColor: '#120F24' },
    bar: { paddingHorizontal: 12 },
    close: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
    head: { alignItems: 'center', paddingHorizontal: 28, marginTop: 8, gap: 6 },
    eyebrow: { ...T.small, color: '#FFB8A6' },
    title: { ...T.title, color: INK, textAlign: 'center' },
    sub: { ...T.small, color: SUB },
    stage: { flex: 1, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
    lines: { position: 'absolute', left: 0, right: -60, top: '18%', height: 120 },
    line: { position: 'absolute', height: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.55)' },
    road: { flexDirection: 'row', gap: 12, alignSelf: 'stretch', justifyContent: 'center', marginTop: -5 },
    dash: { width: 18, height: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.55)' },
    streak: { alignItems: 'center', marginTop: 18 },
    streakValue: { ...T.title, color: INK, fontVariant: ['tabular-nums'] },
    streakLabel: { ...T.caption, color: SUB },
    foot: { alignItems: 'center', gap: 12 },
    ringWrap: { width: RING, height: RING, alignItems: 'center', justifyContent: 'center' },
    hint: { ...T.caption, color: SUB },
});
