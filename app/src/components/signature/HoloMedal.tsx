import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Canvas, Circle, Group, LinearGradient, Line, RadialGradient, vec } from '@shopify/react-native-skia';
import Animated, {
    interpolate,
    useAnimatedStyle,
    useDerivedValue,
    useReducedMotion,
    useSharedValue,
    withSpring,
    withTiming,
} from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { scheduleOnRN } from 'react-native-worklets';
import { Ionicons } from '@expo/vector-icons';
import { haptic } from '@components/v4/Press';
import { useLoopClock } from './useLoopClock';
import { F } from '@/constants/v4';

export type MedalTier = 'PLATINUM' | 'GOLD' | 'SILVER' | 'BRONZE';

// 메달 색은 등급 자체라 토큰이 아닌 금속색을 쓴다
export const METAL: Record<MedalTier, { label: string; en: string; face: string[]; back: string[]; tick: string; text: string }> = {
    PLATINUM: { label: '플래티넘', en: 'Platinum medal', face: ['#F4F6FF', '#C9D2F0', '#8E9BC4', '#5E6A94'], back: ['#5E6A94', '#3B4468'], tick: '#3B446866', text: '#3B4468' },
    GOLD: { label: '금메달', en: 'Gold medal', face: ['#FFF1B8', '#FFC443', '#E8921F', '#B86A10'], back: ['#B86A10', '#7A4408'], tick: '#783C0066', text: '#783C00' },
    SILVER: { label: '은메달', en: 'Silver medal', face: ['#FFFFFF', '#DDE2EA', '#A3AAB8', '#6E7585'], back: ['#6E7585', '#454B58'], tick: '#454B5866', text: '#454B58' },
    BRONZE: { label: '동메달', en: 'Bronze medal', face: ['#FFE0C4', '#E9A06A', '#C77B45', '#8A4E25'], back: ['#8A4E25', '#5A3014'], tick: '#5A301466', text: '#5A3014' },
};

const TICKS = Array.from({ length: 30 }, (_, i) => (i / 30) * Math.PI * 2);
const RAINBOW = ['#FF3C7866', '#FF3C7866', '#5ABEFF66', '#5ABEFF66', '#82FFB466', '#82FFB466', '#FFDC5A66', '#FFDC5A66'];
const RAINBOW_POS = [0, 0.25, 0.25, 0.5, 0.5, 0.75, 0.75, 1];

/**
 * 홀로그램 메달. 끌면 손가락 쪽으로 기울고 무지개 빛이 표면을 미끄러진다. 톡 치면 뒤집혀 뒷면 이야기가 보인다.
 * 손을 떼면 혼자 천천히 흔들린다. 기기 센서는 쓰지 않는다.
 */
export default function HoloMedal({ tier, size = 250, value, unit = '달성', back }: {
    tier: MedalTier;
    size?: number;
    /** 앞면 가운데 큰 글자 — 예: 90% */
    value: string;
    unit?: string;
    back: { eyebrow?: string; title: string; body?: string; foot?: string };
}) {
    const m = METAL[tier];
    const reduced = useReducedMotion();
    const clock = useLoopClock(!reduced);
    const dragX = useSharedValue(0);
    const dragY = useSharedValue(0);
    const hold = useSharedValue(0);
    const flip = useSharedValue(0);

    useEffect(() => { flip.value = 0; }, [tier, flip]);

    const rx = useDerivedValue(() => {
        const idle = reduced ? 0 : Math.sin(clock.value * 0.8) * 22;
        return idle * (1 - hold.value) + dragX.value * hold.value;
    });
    const ry = useDerivedValue(() => {
        const idle = reduced ? 0 : Math.cos(clock.value * 0.6) * 12;
        return idle * (1 - hold.value) + dragY.value * hold.value;
    });

    const front = useAnimatedStyle(() => {
        const a = rx.value + flip.value;
        return {
            opacity: Math.cos((a * Math.PI) / 180) >= 0 ? 1 : 0,
            transform: [{ perspective: 900 }, { rotateX: `${ry.value}deg` }, { rotateY: `${a}deg` }],
        };
    });
    const backStyle = useAnimatedStyle(() => {
        const a = rx.value + flip.value + 180;
        return {
            opacity: Math.cos((a * Math.PI) / 180) >= 0 ? 1 : 0,
            transform: [{ perspective: 900 }, { rotateX: `${ry.value}deg` }, { rotateY: `${a}deg` }],
        };
    });
    const shadow = useAnimatedStyle(() => ({
        transform: [{ translateX: -rx.value * 0.6 }, { scaleX: interpolate(Math.abs(rx.value + flip.value) % 180, [0, 90, 180], [1, 0.5, 1]) }],
    }));

    // 빛이 기울기를 따라 움직인다 — 하이라이트 중심과 무지개 띠의 위치
    const R = size / 2;
    const hi = useDerivedValue(() => vec(R + rx.value * 0.018 * size, R - ry.value * 0.018 * size));
    const bandStart = useDerivedValue(() => vec(rx.value * 2.2, ry.value * 2.2));
    const bandEnd = useDerivedValue(() => vec(rx.value * 2.2 + 34, ry.value * 2.2 + 16));

    const toggle = () => {
        haptic('light');
        flip.value = reduced ? (flip.value ? 0 : 180) : withSpring(flip.value ? 0 : 180, { damping: 16, stiffness: 120 });
    };

    const pan = Gesture.Pan()
        .minDistance(4)
        .onBegin(() => { hold.value = withTiming(1, { duration: 160 }); })
        .onUpdate((e) => {
            dragX.value = Math.max(-28, Math.min(28, (e.x / size - 0.5) * 56));
            dragY.value = Math.max(-28, Math.min(28, -(e.y / size - 0.5) * 56));
        })
        .onFinalize(() => { hold.value = withTiming(0, { duration: 700 }); });
    const tap = Gesture.Tap().onEnd(() => { scheduleOnRN(toggle); });

    return (
        <GestureDetector gesture={Gesture.Exclusive(pan, tap)}>
            <View style={[styles.stage, { width: size, height: size + 40 }]} accessibilityRole="button" accessibilityLabel={`${m.label}, 눌러서 뒤집기`}>
                <Animated.View style={[styles.shadow, { width: size * 0.7, left: size * 0.15, top: size + 14 }, shadow]} />
                <Animated.View style={[styles.face, { width: size, height: size, borderRadius: R }, front]}>
                    <Canvas style={{ width: size, height: size }}>
                        <Circle cx={R} cy={R} r={R}>
                            <RadialGradient c={vec(R * 0.7, R * 0.6)} r={R * 1.25} colors={m.face} positions={[0, 0.45, 0.8, 1]} />
                        </Circle>
                        <Circle cx={R} cy={R} r={R - 3} style="stroke" strokeWidth={6} color="#FFFFFF" opacity={0.35} />
                        <Group>
                            {TICKS.map((a) => (
                                <Line key={a} p1={vec(R + Math.cos(a) * (R - 18), R + Math.sin(a) * (R - 18))} p2={vec(R + Math.cos(a) * (R - 8), R + Math.sin(a) * (R - 8))} strokeWidth={2} color={m.tick} />
                            ))}
                        </Group>
                        <Group clip={{ rect: { x: 0, y: 0, width: size, height: size }, rx: R, ry: R }} blendMode="colorDodge" opacity={0.75}>
                            <Circle cx={R} cy={R} r={R}>
                                <LinearGradient start={bandStart} end={bandEnd} colors={RAINBOW} positions={RAINBOW_POS} mode="repeat" />
                            </Circle>
                            <Circle cx={R} cy={R} r={R}>
                                <RadialGradient c={hi} r={R * 0.7} colors={['#FFFFFFF2', '#FFFFFF00']} />
                            </Circle>
                        </Group>
                    </Canvas>
                    <View style={[StyleSheet.absoluteFill, styles.center]} pointerEvents="none">
                        <Ionicons name="star" size={size * 0.24} color="#FFFFFF" style={styles.star} />
                        <Text style={[styles.value, { fontSize: size * 0.16, lineHeight: size * 0.18, textShadowColor: m.tick }]}>{value}</Text>
                        <Text style={styles.unit}>{unit}</Text>
                    </View>
                </Animated.View>
                <Animated.View style={[styles.face, styles.backFace, { width: size, height: size, borderRadius: R, backgroundColor: m.back[0] }, backStyle]}>
                    <Canvas style={StyleSheet.absoluteFill}>
                        <Circle cx={R} cy={R} r={R}>
                            <LinearGradient start={vec(0, 0)} end={vec(size, size)} colors={m.back} />
                        </Circle>
                    </Canvas>
                    <View style={[styles.backText, { padding: size * 0.14 }]}>
                        {!!back.eyebrow && <Text style={styles.bEyebrow}>{back.eyebrow}</Text>}
                        <Text style={styles.bTitle} numberOfLines={2}>{back.title}</Text>
                        {!!back.body && <Text style={styles.bBody} numberOfLines={3}>{back.body}</Text>}
                        {!!back.foot && <Text style={styles.bFoot}>{back.foot}</Text>}
                    </View>
                </Animated.View>
            </View>
        </GestureDetector>
    );
}

/** 목록 칸에 쓰는 작은 메달 — 리본과 별 */
export function MedalGlyph({ tier, size = 40, locked = false }: { tier: MedalTier; size?: number; locked?: boolean }) {
    const m = METAL[tier];
    const r = size * 0.32;
    const cx = size / 2;
    const cy = size * 0.62;
    const ribbon = locked ? ['#D5D5DB', '#C2C2CA'] : ['#4D8DFF', '#8B6CFF'];
    return (
        <View style={{ width: size, height: size }}>
            <Canvas style={{ width: size, height: size }}>
                <Group>
                    <Line p1={vec(cx - r * 0.9, 0)} p2={vec(cx - r * 0.2, cy - r * 0.6)} strokeWidth={size * 0.18} color={ribbon[0]} />
                    <Line p1={vec(cx + r * 0.9, 0)} p2={vec(cx + r * 0.2, cy - r * 0.6)} strokeWidth={size * 0.18} color={ribbon[1]} />
                </Group>
                <Circle cx={cx} cy={cy} r={r}>
                    <RadialGradient c={vec(cx - r * 0.3, cy - r * 0.4)} r={r * 1.4} colors={locked ? ['#EDEDF2', '#C9C9D1'] : m.face} />
                </Circle>
            </Canvas>
            <View style={[StyleSheet.absoluteFill, { alignItems: 'center', paddingTop: cy - size * 0.13 }]} pointerEvents="none">
                <Ionicons name="star" size={size * 0.26} color="#FFFFFF" />
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    stage: { alignItems: 'center' },
    shadow: { position: 'absolute', height: 16, borderRadius: 8, backgroundColor: '#3C1E0A', opacity: 0.18 },
    face: { position: 'absolute', top: 0, left: 0, overflow: 'hidden', backfaceVisibility: 'hidden' },
    backFace: {},
    center: { alignItems: 'center', justifyContent: 'center' },
    star: { marginBottom: 2 },
    value: { fontFamily: F.bold, color: '#FFFFFF', letterSpacing: -1.5, textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 6 },
    unit: { fontFamily: F.bold, fontSize: 12, color: '#FFFFFF' },
    backText: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', gap: 4 },
    bEyebrow: { fontFamily: F.medium, fontSize: 12, color: '#FFFFFF', opacity: 0.85 },
    bTitle: { fontFamily: F.bold, fontSize: 22, lineHeight: 28, color: '#FFFFFF', textAlign: 'center', letterSpacing: -0.6 },
    bBody: { fontFamily: F.regular, fontSize: 12.5, lineHeight: 18, color: '#FFFFFF', textAlign: 'center' },
    bFoot: { fontFamily: F.bold, fontSize: 12, color: '#FFD66B', marginTop: 2 },
});
