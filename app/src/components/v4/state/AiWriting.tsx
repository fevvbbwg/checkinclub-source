import React, { useEffect, useState } from 'react';
import { LayoutChangeEvent, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { Canvas, Circle, LinearGradient, RadialGradient, Rect, vec } from '@shopify/react-native-skia';
import Animated, {
    Easing,
    FadeIn,
    FadeOut,
    useAnimatedStyle,
    useReducedMotion,
    useSharedValue,
    withRepeat,
    withTiming,
} from 'react-native-reanimated';
import { StateIcon } from './StateArt';
import { IndeterminateBar } from './InlineSpinner';
import { T } from '@/constants/v4';

const STEP_MS = 2400;

/**
 * AI 가 긴 글을 쓰는 동안의 화면. 해 질 녘 하늘 위에 문서 타일이 숨 쉬고,
 * 지금 하는 일 문구를 몇 초마다 바꿔 '멈춘 게 아니라 쓰고 있다'를 보여 준다.
 * 끝을 모르므로 막대는 오가기만 한다.
 */
export default function AiWriting({
    title = 'AI가 리포트를\n쓰는 중이에요',
    lines = ['체크인 기록을 읽는 중', '요일 패턴을 찾는 중', '강점과 약점을 정리하는 중', '처방을 쓰는 중'],
    hint,
    style,
}: {
    title?: string;
    /** 돌아가며 보여 줄 단계 문구 */
    lines?: string[];
    /** 막대 아래 작은 안내. 실제로 되는 일만 적는다 */
    hint?: string;
    style?: StyleProp<ViewStyle>;
}) {
    const reduced = useReducedMotion();
    const [size, setSize] = useState({ w: 0, h: 0 });
    const [step, setStep] = useState(0);
    const breathe = useSharedValue(0);

    useEffect(() => {
        if (lines.length < 2) return;
        const id = setInterval(() => setStep((s) => (s + 1) % lines.length), STEP_MS);
        return () => clearInterval(id);
    }, [lines.length]);

    useEffect(() => {
        if (reduced) return;
        breathe.value = withRepeat(withTiming(1, { duration: 1600, easing: Easing.inOut(Easing.sin) }), -1, true);
    }, [reduced, breathe]);

    const tile = useAnimatedStyle(() => ({ transform: [{ scale: 1 + 0.04 * breathe.value }] }));
    const twinkle = useAnimatedStyle(() => ({ opacity: 0.55 + 0.45 * breathe.value, transform: [{ rotate: `${18 * breathe.value}deg` }] }));

    const onLayout = (e: LayoutChangeEvent) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height });
    const { w, h } = size;

    return (
        <View style={[styles.root, style]} onLayout={onLayout} accessibilityRole="progressbar" accessibilityLabel={title.replace('\n', ' ')}>
            {w > 0 && (
                <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
                    <Rect x={0} y={0} width={w} height={h}>
                        <LinearGradient start={vec(0, 0)} end={vec(0, h)} colors={['#F5264A', '#C64BC9']} />
                    </Rect>
                    <Circle cx={w * 0.15} cy={h * 0.05} r={w * 1.1}>
                        <RadialGradient c={vec(w * 0.15, h * 0.05)} r={w * 1.1} colors={['#FF4D6DFF', '#FF4D6D00']} />
                    </Circle>
                    <Circle cx={w * 0.95} cy={h * 0.2} r={w * 0.9}>
                        <RadialGradient c={vec(w * 0.95, h * 0.2)} r={w * 0.9} colors={['#FF8A5CE6', '#FF8A5C00']} />
                    </Circle>
                    <Circle cx={w * 0.6} cy={h * 0.95} r={w * 1.2}>
                        <RadialGradient c={vec(w * 0.6, h * 0.95)} r={w * 1.2} colors={['#9B6BFFE6', '#9B6BFF00']} />
                    </Circle>
                </Canvas>
            )}

            <View style={styles.center}>
                <Animated.View style={[styles.tile, tile]}>
                    <StateIcon name="doc" size={72} />
                    <Animated.View style={[styles.spark, twinkle]}>
                        <StateIcon name="spark" size={34} />
                    </Animated.View>
                </Animated.View>

                <Text style={styles.title}>{title}</Text>

                <View style={styles.stepBox}>
                    <Animated.Text
                        key={step}
                        entering={reduced ? undefined : FadeIn.duration(260)}
                        exiting={reduced ? undefined : FadeOut.duration(180)}
                        style={styles.step}
                        numberOfLines={1}
                    >
                        {lines[step] ?? ''}
                    </Animated.Text>
                </View>

                <IndeterminateBar light height={6} style={styles.bar} />
                {!!hint && <Text style={styles.hint}>{hint}</Text>}
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    root: { flex: 1, overflow: 'hidden', backgroundColor: '#F5264A' },
    center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 40 },
    tile: {
        width: 140, height: 140, borderRadius: 40, borderCurve: 'continuous',
        backgroundColor: '#FFFFFFF0',
        alignItems: 'center', justifyContent: 'center',
        shadowColor: '#5A1040', shadowOpacity: 0.25, shadowRadius: 24, shadowOffset: { width: 0, height: 10 },
    },
    spark: { position: 'absolute', right: -12, top: -10 },
    title: { ...T.hero, fontSize: 28, lineHeight: 36, color: '#FFFFFF', textAlign: 'center', marginTop: 26 },
    stepBox: { height: 22, marginTop: 10, alignSelf: 'stretch', alignItems: 'center' },
    step: { ...T.body, color: '#FFFFFFE6', position: 'absolute' },
    bar: { width: 220, alignSelf: 'center', marginTop: 22 },
    hint: { ...T.small, color: '#FFFFFFCC', marginTop: 16, textAlign: 'center' },
});
