import React, { useEffect } from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import Animated, {
    Easing,
    useAnimatedStyle,
    useSharedValue,
    withDelay,
    withRepeat,
    withSpring,
    withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import { Spring, V4 } from '@/constants/v4';

let seq = 0;

/**
 * 화면 머리에 번지는 빛. Arc 의 그라디언트처럼 색이 면이 아니라 '빛'으로 보여야 한다.
 * 빨강 · 살구 · 연보라 세 덩이가 아주 천천히 떠다니고, 아래쪽은 바탕으로 사라진다.
 * 글씨 뒤를 지나가므로 진하게 올리지 않는다.
 */
export default function Aura({
    height = 360,
    strength = 1,
    fade = V4.page,
    glow = false,
    style,
}: {
    height?: number;
    strength?: number;
    /** 아래쪽을 녹일 바탕색. null 이면 녹이지 않는다 (오버레이 위) */
    fade?: string | null;
    /** 켜지면 빛이 한 번 부풀었다가 더 밝은 채로 머문다 — 상태가 바뀌었다는 신호 */
    glow?: boolean;
    style?: StyleProp<ViewStyle>;
}) {
    const g = useSharedValue(glow ? 1 : 0);

    useEffect(() => {
        g.value = withSpring(glow ? 1 : 0, Spring.gentle);
    }, [glow, g]);

    const boost = useAnimatedStyle(() => ({
        opacity: 0.85 + 0.15 * g.value,
        transform: [{ scale: 1 + 0.12 * g.value }],
    }));

    return (
        <View pointerEvents="none" style={[styles.wrap, { height }, style]}>
            <Animated.View style={[StyleSheet.absoluteFill, boost]}>
                <Blob color={V4.red} size={340} x={-90} y={-130} dx={36} dy={22} period={7000} opacity={0.30 * strength} />
                <Blob color={V4.coral} size={300} x={170} y={-90} dx={-30} dy={28} period={8600} delay={600} opacity={0.26 * strength} />
                <Blob color={V4.lavender} size={260} x={60} y={30} dx={26} dy={-18} period={9800} delay={1200} opacity={0.16 * strength} />
            </Animated.View>
            {fade && <Fade color={fade} />}
        </View>
    );
}

function Blob({
    color,
    size,
    x,
    y,
    dx,
    dy,
    period,
    delay = 0,
    opacity,
}: {
    color: string;
    size: number;
    x: number;
    y: number;
    dx: number;
    dy: number;
    period: number;
    delay?: number;
    opacity: number;
}) {
    const id = React.useMemo(() => `v4aura${seq++}`, []);
    const t = useSharedValue(0);

    useEffect(() => {
        t.value = withDelay(
            delay,
            withRepeat(withTiming(1, { duration: period, easing: Easing.inOut(Easing.sin) }), -1, true),
        );
    }, [t, period, delay]);

    const anim = useAnimatedStyle(() => ({
        transform: [
            { translateX: x + dx * t.value },
            { translateY: y + dy * t.value },
            { scale: 1 + 0.08 * t.value },
        ],
    }));

    return (
        <Animated.View style={[styles.blob, { width: size, height: size }, anim]}>
            <Svg width={size} height={size}>
                <Defs>
                    <RadialGradient id={id} cx="0.5" cy="0.5" r="0.5">
                        <Stop offset="0" stopColor={color} stopOpacity={opacity} />
                        <Stop offset="0.55" stopColor={color} stopOpacity={opacity * 0.45} />
                        <Stop offset="1" stopColor={color} stopOpacity="0" />
                    </RadialGradient>
                </Defs>
                <Rect width={size} height={size} fill={`url(#${id})`} />
            </Svg>
        </Animated.View>
    );
}

/** 아래쪽 절반을 바탕으로 녹인다 — 빛이 어디서 끝나는지 보이면 안 된다 */
function Fade({ color }: { color: string }) {
    const id = React.useMemo(() => `v4auraFade${seq++}`, []);
    return (
        <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none">
            <Defs>
                <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0" stopColor={color} stopOpacity="0" />
                    <Stop offset="0.5" stopColor={color} stopOpacity="0.2" />
                    <Stop offset="1" stopColor={color} stopOpacity="1" />
                </LinearGradient>
            </Defs>
            <Rect width="100%" height="100%" fill={`url(#${id})`} />
        </Svg>
    );
}

const styles = StyleSheet.create({
    wrap: { position: 'absolute', top: 0, left: 0, right: 0, overflow: 'hidden' },
    blob: { position: 'absolute', top: 0, left: 0 },
});
