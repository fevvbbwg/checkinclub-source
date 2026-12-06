import React, { useEffect, useState } from 'react';
import { LayoutChangeEvent, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import Animated, {
    Easing,
    useAnimatedStyle,
    useReducedMotion,
    useSharedValue,
    withDelay,
    withRepeat,
    withSequence,
    withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import AuthMark from '@components/ui/auth/AuthMark';
import Kart from '@components/race/Kart';
import { RACERS, SupervisorConfig } from '@components/supervisor/config';
import { V4 } from '@/constants/v4';

/**
 * 화면 안의 작은 로딩들. 진행률을 모를 때만 쓴다 — 숫자를 지어내지 않는다.
 * - brand: 빨간 체크 배지 둘레를 점 하나가 돈다 (화면 가운데 한 곳)
 * - dots: 점 세 개가 차례로 뛴다 (버튼 안 · AI 답변 기다릴 때)
 * - kart: 카트가 제자리에서 달리고 차선이 뒤로 흐른다 (당겨서 새로고침 · 목록 더 불러오기)
 */
export default function InlineSpinner({
    kind = 'brand',
    size,
    color,
    driver,
    style,
}: {
    kind?: 'brand' | 'dots' | 'kart';
    size?: number;
    color?: string;
    /** kart 일 때 탈 캐릭터. 비우면 일반 레이서 */
    driver?: SupervisorConfig | null;
    style?: StyleProp<ViewStyle>;
}) {
    if (kind === 'dots') return <TypingDots size={size} color={color} style={style} />;
    if (kind === 'kart') return <KartRoad width={size} driver={driver} style={style} />;
    return (
        <View style={[styles.center, style]} accessibilityRole="progressbar" accessibilityLabel="불러오는 중">
            <AuthMark size={size ?? 96} hero />
        </View>
    );
}

/** 점 세 개가 차례로 떠오른다 */
export function TypingDots({ size = 7, color = V4.ink3, style }: { size?: number; color?: string; style?: StyleProp<ViewStyle> }) {
    return (
        <View style={[styles.dots, { gap: size * 0.6 }, style]} accessibilityLabel="기다리는 중">
            {[0, 1, 2].map((i) => <Dot key={i} i={i} size={size} color={color} />)}
        </View>
    );
}

function Dot({ i, size, color }: { i: number; size: number; color: string }) {
    const reduced = useReducedMotion();
    const t = useSharedValue(0);
    useEffect(() => {
        if (reduced) return;
        t.value = withDelay(i * 140, withRepeat(withSequence(
            withTiming(1, { duration: 280, easing: Easing.out(Easing.quad) }),
            withTiming(0, { duration: 280, easing: Easing.in(Easing.quad) }),
            withTiming(0, { duration: 260 }),
        ), -1, false));
    }, [i, reduced, t]);
    const s = useAnimatedStyle(() => ({
        opacity: 0.45 + 0.55 * t.value,
        transform: [{ translateY: -size * 0.5 * t.value }],
    }));
    return <Animated.View style={[{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }, s]} />;
}

const DASH = 26;
const GAP = 22;

/** 제자리에서 달리는 카트 — 차선이 뒤로 흘러 앞으로 가는 것처럼 보인다 */
export function KartRoad({
    width = 220,
    driver,
    style,
}: {
    width?: number;
    driver?: SupervisorConfig | null;
    style?: StyleProp<ViewStyle>;
}) {
    const reduced = useReducedMotion();
    const t = useSharedValue(0);
    useEffect(() => {
        if (reduced) return;
        t.value = withRepeat(withTiming(1, { duration: 520, easing: Easing.linear }), -1, false);
    }, [reduced, t]);
    const flow = useAnimatedStyle(() => ({ transform: [{ translateX: -(DASH + GAP) * t.value }] }));
    const count = Math.ceil(width / (DASH + GAP)) + 2;

    return (
        <View style={[{ width, alignSelf: 'center' }, style]} accessibilityRole="progressbar" accessibilityLabel="불러오는 중">
            <View style={styles.kartRow}>
                <Kart driver={driver === undefined ? RACERS[0] : driver} level={1} width={Math.round(width * 0.36)} still={reduced} />
            </View>
            <View style={styles.road}>
                <Animated.View style={[styles.dashes, flow]}>
                    {Array.from({ length: count }).map((_, i) => (
                        <View key={i} style={[styles.dash, { width: DASH, marginRight: GAP }]} />
                    ))}
                </Animated.View>
            </View>
        </View>
    );
}

/** 끝을 모르는 진행 막대 — 짧은 빨간 조각이 트랙을 오간다 */
export function IndeterminateBar({
    height = 6,
    light = false,
    style,
}: {
    height?: number;
    /** 진한 그라디언트 위 — 흰 트랙 · 흰 조각 */
    light?: boolean;
    style?: StyleProp<ViewStyle>;
}) {
    const reduced = useReducedMotion();
    const [w, setW] = useState(0);
    const t = useSharedValue(0);
    const seg = w * 0.38;

    useEffect(() => {
        if (reduced || w <= 0) return;
        t.value = withRepeat(withTiming(1, { duration: 1300, easing: Easing.inOut(Easing.cubic) }), -1, true);
    }, [reduced, w, t]);

    const move = useAnimatedStyle(() => ({ transform: [{ translateX: (w - seg) * t.value }] }));
    const onLayout = (e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width);

    return (
        <View
            onLayout={onLayout}
            style={[styles.bar, { height, borderRadius: height / 2 }, light ? styles.barLight : styles.barTrack, style]}
        >
            {w > 0 && (
                <Animated.View style={[{ width: reduced ? w : seg, height, borderRadius: height / 2, overflow: 'hidden' }, reduced && styles.barCalm, move]}>
                    {light ? (
                        <View style={[StyleSheet.absoluteFill, { backgroundColor: '#FFFFFF' }]} />
                    ) : (
                        <Svg width="100%" height="100%">
                            <Defs>
                                <LinearGradient id="ibar" x1="0" y1="0" x2="1" y2="0">
                                    <Stop offset="0" stopColor={V4.red} />
                                    <Stop offset="1" stopColor={V4.coral} />
                                </LinearGradient>
                            </Defs>
                            <Rect width="100%" height="100%" fill="url(#ibar)" />
                        </Svg>
                    )}
                </Animated.View>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    center: { alignItems: 'center', justifyContent: 'center' },
    dots: { flexDirection: 'row', alignItems: 'center', paddingVertical: 4 },
    kartRow: { alignItems: 'center', marginBottom: -4 },
    road: { height: 4, overflow: 'hidden' },
    dashes: { flexDirection: 'row' },
    dash: { height: 4, borderRadius: 2, backgroundColor: V4.ink3 },
    bar: { overflow: 'hidden', alignSelf: 'stretch' },
    barTrack: { backgroundColor: V4.surface2 },
    barLight: { backgroundColor: '#FFFFFF4D' },
    // 움직임을 줄인 경우엔 막대 전체가 옅게 깔린다
    barCalm: { opacity: 0.35 },
});
