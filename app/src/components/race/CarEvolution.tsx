import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
    Easing,
    useAnimatedStyle,
    useReducedMotion,
    useSharedValue,
    withDelay,
    withSequence,
    withSpring,
    withTiming,
} from 'react-native-reanimated';
import { Canvas, Circle, RadialGradient, vec } from '@shopify/react-native-skia';
import Kart, { kartHeight } from './Kart';
import { useSupervisor } from '@/context/SupervisorContext';
import { Spring } from '@/constants/v4';

/** 차량 진화 순간 — 타던 차가 빛에 싸여 사라지고 새 차가 튀어나온다 */
export default function CarEvolution({ level, width = 190, delay = 450 }: {
    level: number;
    width?: number;
    delay?: number;
}) {
    const { supervisor } = useSupervisor();
    const reduced = useReducedMotion();
    const swap = useSharedValue(reduced ? 1 : 0);
    const pop = useSharedValue(reduced ? 1 : 0.86);
    const flash = useSharedValue(0);

    useEffect(() => {
        if (reduced) return;
        swap.value = withDelay(delay, withTiming(1, { duration: 200, easing: Easing.bezier(0.23, 1, 0.32, 1) }));
        pop.value = withDelay(delay, withSpring(1, Spring.bouncy));
        flash.value = withDelay(
            delay - 120,
            withSequence(withTiming(1, { duration: 140 }), withTiming(0, { duration: 420 })),
        );
    }, [reduced, delay, swap, pop, flash]);

    const before = useAnimatedStyle(() => ({ opacity: 1 - swap.value, transform: [{ scale: 1 + swap.value * 0.06 }] }));
    const after = useAnimatedStyle(() => ({ opacity: swap.value, transform: [{ scale: pop.value }] }));
    const light = useAnimatedStyle(() => ({ opacity: flash.value, transform: [{ scale: 0.7 + flash.value * 0.5 }] }));

    const height = kartHeight(width);
    const glow = width * 0.72;
    return (
        <View style={{ width, height }} accessibilityLabel={`LV ${level} 차량으로 진화`}>
            {level > 1 && (
                <Animated.View style={[StyleSheet.absoluteFill, before]}>
                    <Kart driver={supervisor} level={level - 1} width={width} still />
                </Animated.View>
            )}
            <Animated.View style={[StyleSheet.absoluteFill, after]}>
                <Kart driver={supervisor} level={level} width={width} />
            </Animated.View>
            <Animated.View pointerEvents="none" style={[styles.light, { left: width / 2 - glow, top: height / 2 - glow }, light]}>
                <Canvas style={{ width: glow * 2, height: glow * 2 }}>
                    <Circle cx={glow} cy={glow} r={glow}>
                        <RadialGradient c={vec(glow, glow)} r={glow} colors={['rgba(255,244,220,1)', 'rgba(255,170,130,0.7)', 'rgba(255,122,80,0)']} positions={[0, 0.45, 1]} />
                    </Circle>
                </Canvas>
            </Animated.View>
        </View>
    );
}

const styles = StyleSheet.create({
    light: { position: 'absolute', opacity: 0 },
});
