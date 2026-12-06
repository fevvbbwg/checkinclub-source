import React, { useEffect, useRef } from 'react';
import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { Canvas, Fill, Shader, Skia } from '@shopify/react-native-skia';
import Animated, {
    useAnimatedStyle,
    useDerivedValue,
    useReducedMotion,
    useSharedValue,
    withSequence,
    withSpring,
    withTiming,
} from 'react-native-reanimated';
import { useLoopClock } from './useLoopClock';
import { R4, T } from '@/constants/v4';

/**
 * 연속 기록 불꽃. 셰이더 하나로 그려서 입자 수와 상관없이 비용이 일정하다.
 * 크기는 연속 일수를 따라 자라고, 7 · 14 · 21 · 30일에 색이 바뀐다.
 */
const SRC = Skia.RuntimeEffect.Make(`
uniform float2 res;
uniform float time;
uniform float power;
uniform float sparks;
uniform float3 c1;
uniform float3 c2;
uniform float3 c3;
uniform float3 cg;

float hash(float2 p) { return fract(sin(dot(p, float2(127.1, 311.7))) * 43758.5453); }
float noise(float2 p) {
    float2 i = floor(p);
    float2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + float2(1.0, 0.0)), f.x),
               mix(hash(i + float2(0.0, 1.0)), hash(i + float2(1.0, 1.0)), f.x), f.y);
}
float fbm(float2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; }
    return v;
}

half4 main(float2 xy) {
    float2 p = float2((xy.x - res.x * 0.5) / res.y, 1.0 - xy.y / res.y);
    float base = 0.1;
    float h = 0.22 + 0.62 * power;
    float w = 0.07 + 0.13 * power;
    float y = (p.y - base) / h;
    float n = fbm(float2(p.x * 3.4, p.y * 2.8 - time * 2.1));
    float n2 = fbm(float2(p.x * 7.0 + 3.1, p.y * 6.0 - time * 3.3));
    float yy = clamp(y, 0.0, 1.0);
    float x = p.x + (n - 0.5) * 0.2 * yy + sin(time * 3.1 + p.y * 9.0) * 0.012 * yy;
    float shapeW = w * (1.0 - pow(yy, 1.35)) * (0.55 + 0.45 * smoothstep(-0.35, 0.18, y));
    float d = abs(x) / max(shapeW, 0.001);
    float body = (1.0 - smoothstep(0.45, 1.0, d))
        * smoothstep(-0.28, 0.02, y)
        * (1.0 - smoothstep(0.62, 1.02, y + (n2 - 0.5) * 0.4));
    float heat = clamp(body * (1.2 - yy * 0.85) * (0.7 + 0.6 * n2), 0.0, 1.0);

    float3 col = mix(c3, c2, smoothstep(0.12, 0.5, heat));
    col = mix(col, c1, smoothstep(0.55, 0.92, heat));
    float a = clamp(heat * 1.5, 0.0, 1.0);

    // 바닥에 번지는 빛
    float2 gp = (p - float2(0.0, base + h * 0.3)) * float2(1.15, 1.0);
    float g = exp(-length(gp) * 3.2 / (0.55 + power)) * 0.42;

    // 불티 — 7일부터 위로 날린다
    float sp = 0.0;
    for (int i = 0; i < 18; i++) {
        float fi = float(i);
        float on = step(fi, sparks - 0.5);
        float u = fract(time * 0.33 + fi * 0.137);
        float sx = sin(fi * 7.3 + time) * (0.12 + fi * 0.008) * (0.6 + power);
        float sy = base + u * 0.75;
        float r = length(p - float2(sx, sy));
        sp += on * (1.0 - u) * smoothstep(0.009, 0.0, r);
    }

    float3 rgb = col * a + cg * g * (1.0 - a) + float3(1.0, 0.86, 0.63) * sp;
    float alpha = clamp(a + g * (1.0 - a) + sp, 0.0, 1.0);
    return half4(half3(min(rgb, float3(alpha))), half(alpha));
}
`)!;

type Tier = { min: number; name: string; sub: string; c1: number[]; c2: number[]; c3: number[]; glow: number[] };

const RGB = (r: number, g: number, b: number) => [r / 255, g / 255, b / 255];

const TIERS: Tier[] = [
    { min: 0, name: '꺼진 불', sub: '오늘 체크인하면 다시 켜져요', c1: RGB(255, 200, 150), c2: RGB(200, 90, 60), c3: RGB(120, 40, 60), glow: RGB(160, 70, 60) },
    { min: 1, name: '불씨', sub: '오늘 켰어요', c1: RGB(255, 235, 170), c2: RGB(255, 140, 50), c3: RGB(245, 38, 74), glow: RGB(255, 110, 60) },
    { min: 3, name: '작은 불', sub: '시작은 작아도 돼요', c1: RGB(255, 235, 170), c2: RGB(255, 140, 50), c3: RGB(245, 38, 74), glow: RGB(255, 110, 60) },
    { min: 7, name: '타오르는 불', sub: '일주일을 넘겼어요', c1: RGB(255, 235, 170), c2: RGB(255, 140, 50), c3: RGB(245, 38, 74), glow: RGB(255, 110, 60) },
    { min: 14, name: '푸른 불꽃', sub: '이제 습관이에요', c1: RGB(220, 245, 255), c2: RGB(70, 160, 255), c3: RGB(255, 110, 70), glow: RGB(70, 160, 255) },
    { min: 21, name: '보랏빛 불꽃', sub: '3주를 넘겼어요', c1: RGB(230, 240, 255), c2: RGB(150, 110, 255), c3: RGB(255, 70, 160), glow: RGB(150, 110, 255) },
    { min: 30, name: '전설의 불꽃', sub: '한 달을 달렸어요', c1: RGB(255, 255, 240), c2: RGB(255, 210, 90), c3: RGB(200, 120, 255), glow: RGB(255, 190, 90) },
];

export function flameTier(streak: number): Tier {
    let t = TIERS[0];
    for (const x of TIERS) if (streak >= x.min) t = x;
    return t;
}

/** 0 은 꺼진 불씨, 30일에서 가장 크다 */
const powerOf = (streak: number) => (streak <= 0 ? 0.04 : 0.18 + (Math.min(streak, 30) / 30) * 0.82);

/** 불꽃 캔버스만. 바탕은 투명이라 어두운 면 위에 얹는다 */
export function StreakFlame({ streak, width, height, style }: {
    streak: number;
    width: number;
    height: number;
    style?: StyleProp<ViewStyle>;
}) {
    const tier = flameTier(streak);
    const clock = useLoopClock(true);
    const power = useSharedValue(powerOf(streak));
    const prev = useRef(streak);

    // 기록이 늘면 한 번 확 커졌다가 자리를 잡는다
    useEffect(() => {
        const to = powerOf(streak);
        if (streak > prev.current) {
            power.value = withSequence(withTiming(Math.min(1.15, to + 0.25), { duration: 160 }), withSpring(to, { damping: 12, stiffness: 120 }));
        } else {
            power.value = withTiming(to, { duration: 400 });
        }
        prev.current = streak;
    }, [streak, power]);

    const sparks = streak >= 7 ? Math.min(streak * 0.6, 18) : 0;
    const uniforms = useDerivedValue(() => ({
        res: [width, height],
        time: clock.value,
        power: power.value,
        sparks,
        c1: tier.c1,
        c2: tier.c2,
        c3: tier.c3,
        cg: tier.glow,
    }));

    return (
        <Canvas style={StyleSheet.flatten([{ width, height }, style])} pointerEvents="none">
            <Fill>
                <Shader source={SRC} uniforms={uniforms} />
            </Fill>
        </Canvas>
    );
}

const BG = '#120F24';
const INK = '#FFFFFF';
const SUB = '#C9C4DA';
const MAX_DAYS = 30;

/**
 * 홈의 연속 기록 칸. 왼쪽에 불꽃, 오른쪽에 일수와 단계, 아래에 지금 · 내 최고 위치.
 * 어두운 바탕은 불빛이 보이도록 라이트 · 다크 모두 같다.
 */
export default function StreakFlameCard({ streak, best, style }: {
    streak: number;
    /** 최장 연속. 모르면 비워 둔다 */
    best?: number | null;
    style?: StyleProp<ViewStyle>;
}) {
    const tier = flameTier(streak);
    const reduced = useReducedMotion();
    const atBest = !!best && best >= 3 && streak >= best;
    const sub = atBest ? '내 최고 기록이에요' : tier.sub;

    // 숫자는 오를 때 살짝 튄다
    const bump = useSharedValue(1);
    const prev = useRef(streak);
    useEffect(() => {
        if (streak > prev.current && !reduced) bump.value = withSequence(withTiming(1.12, { duration: 140 }), withSpring(1, { damping: 10, stiffness: 220 }));
        prev.current = streak;
    }, [streak, reduced, bump]);
    const numStyle = useAnimatedStyle(() => ({ transform: [{ scale: bump.value }] }));

    const pct = (n: number) => `${Math.min(n, MAX_DAYS) / MAX_DAYS * 100}%` as const;
    const flameW = 116;

    return (
        <View style={[styles.card, style]} accessibilityLabel={`연속 ${streak}일, ${tier.name}`}>
            <View style={styles.row}>
                <StreakFlame streak={streak} width={flameW} height={150} style={styles.flame} />
                <View style={styles.text}>
                    <Text style={styles.stage}>{tier.name}</Text>
                    <Animated.View style={[styles.numRow, numStyle]}>
                        <Text style={styles.num}>{streak}</Text>
                        <Text style={styles.unit}>일 연속</Text>
                    </Animated.View>
                    <Text style={styles.sub} numberOfLines={1}>{sub}</Text>
                </View>
            </View>
            <View style={styles.trackWrap}>
                <View style={styles.track}>
                    <View style={[styles.trackFill, { width: pct(streak) }]} />
                    {!!best && best > 0 && <View style={[styles.bestTick, { left: pct(best) }]} />}
                </View>
                <View style={styles.marks}>
                    <Text style={[styles.mark, { left: pct(streak) }]}>지금</Text>
                    {/* 두 표시가 겹칠 만큼 가까우면 최고 기록 쪽은 생략한다 */}
                    {!!best && best > 0 && Math.abs(Math.min(best, MAX_DAYS) - Math.min(streak, MAX_DAYS)) >= 6 && (
                        <Text style={[styles.mark, best >= 22 ? { right: 0, transform: [] } : { left: pct(best) }]}>내 최고 {best}일</Text>
                    )}
                </View>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    card: { backgroundColor: BG, borderRadius: R4.card, borderCurve: 'continuous', overflow: 'hidden', paddingBottom: 14 },
    row: { flexDirection: 'row', alignItems: 'flex-end' },
    flame: { marginLeft: 6 },
    text: { flex: 1, paddingBottom: 20, paddingRight: 18 },
    stage: { ...T.caption, fontSize: 12, color: '#FFB7A3' },
    numRow: { flexDirection: 'row', alignItems: 'baseline', gap: 4, transformOrigin: 'left center' },
    num: { ...T.numLg, fontSize: 48, lineHeight: 54, color: INK, fontVariant: ['tabular-nums'] },
    unit: { ...T.bodyB, color: INK },
    sub: { ...T.small, color: SUB, marginTop: 2 },
    trackWrap: { paddingHorizontal: 18 },
    track: { height: 4, borderRadius: 2, backgroundColor: '#FFFFFF29', overflow: 'visible' },
    trackFill: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 2, backgroundColor: '#FF7A50' },
    bestTick: { position: 'absolute', top: -3, width: 2, height: 10, marginLeft: -1, borderRadius: 1, backgroundColor: '#FFD6C9' },
    marks: { height: 18, marginTop: 4 },
    mark: { position: 'absolute', ...T.caption, fontSize: 10.5, color: '#FFD6C9', transform: [{ translateX: -10 }] },
});
