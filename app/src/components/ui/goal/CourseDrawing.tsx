import React, { useEffect, useMemo, useState } from 'react';
import { StatusBar, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Canvas, Circle, Path, Skia } from '@shopify/react-native-skia';
import Animated, {
    cancelAnimation,
    Easing,
    FadeIn,
    FadeInDown,
    FadeOutUp,
    useReducedMotion,
    useSharedValue,
    withDelay,
    withRepeat,
    withSequence,
    withTiming,
} from 'react-native-reanimated';
import Kart from '@components/race/Kart';
import Sky from './Sky';
import { useSupervisor } from '@/context/SupervisorContext';
import { T, V4 } from '@/constants/v4';

const LINES = ['설문 답변을 읽는 중', '구간을 나누는 중', '매일 할 일을 고르는 중', '거의 다 됐어요'];
const STAGE = 340;
const CAR = 96;

/**
 * 코스 설계 중. 차가 출발점에 서 있고, 거기서 굽은 길이 아래로 그려져 내려간다.
 * 수십 초 걸리는 일이라 아래 한 줄이 지금 하는 일을 바꿔 가며 말한다.
 */
export default function CourseDrawing({ title = '코스를 그리고 있어요', lines = LINES, level }: {
    title?: string;
    lines?: string[];
    level?: number;
}) {
    const { width: W } = useWindowDimensions();
    const { supervisor } = useSupervisor();
    const reduced = useReducedMotion();
    const [line, setLine] = useState(0);
    const draw = useSharedValue(reduced ? 1 : 0);

    const pts = useMemo(() => ({
        a: { x: W * 0.7, y: 58 },
        b: { x: W * 0.16, y: 146 },
        c: { x: W * 0.74, y: 232 },
        d: { x: W * 0.1, y: 312 },
    }), [W]);

    const path = useMemo(() => {
        const { a, b, c, d } = pts;
        return Skia.Path.MakeFromSVGString(
            `M${a.x} ${a.y} C${a.x - W * 0.3} ${a.y + 6} ${b.x - W * 0.1} ${b.y - 50} ${b.x} ${b.y}` +
            ` S${c.x + W * 0.12} ${c.y - 40} ${c.x} ${c.y}` +
            ` S${d.x + W * 0.2} ${d.y - 4} ${d.x} ${d.y}`,
        )!;
    }, [pts, W]);

    useEffect(() => {
        if (!reduced) {
            draw.value = withRepeat(
                withSequence(
                    withTiming(1, { duration: 2600, easing: Easing.inOut(Easing.cubic) }),
                    withDelay(500, withTiming(0, { duration: 0 })),
                ),
                -1,
                false,
            );
        }
        // 마지막 줄에서 멈춘다 — 다 끝난 척 돌아가지 않게
        const t = setInterval(() => setLine((n) => Math.min(n + 1, lines.length - 1)), 5000);
        return () => {
            clearInterval(t);
            cancelAnimation(draw);
        };
    }, [draw, reduced, lines.length]);

    return (
        <Animated.View entering={FadeIn.duration(260)} style={styles.root} accessibilityLiveRegion="polite">
            <StatusBar barStyle="light-content" animated />
            <Sky />
            <View style={styles.head}>
                <Text style={styles.title}>{title}</Text>
                <View style={styles.lineSlot}>
                    <Animated.Text key={line} entering={FadeInDown.springify().damping(18)} exiting={FadeOutUp.duration(160)} style={styles.line}>
                        {lines[line]}
                    </Animated.Text>
                </View>
            </View>

            <View style={styles.stage}>
                <Canvas style={StyleSheet.absoluteFill}>
                    <Path path={path} style="stroke" strokeWidth={22} strokeCap="round" color="#FFFFFF" opacity={0.22} />
                    <Path path={path} style="stroke" strokeWidth={4} strokeCap="round" color="#FFFFFF" start={0} end={draw} />
                    <Circle cx={pts.b.x} cy={pts.b.y} r={8} color="#FFFFFF" />
                    <Circle cx={pts.c.x} cy={pts.c.y} r={7} color="#FFFFFF" opacity={0.75} />
                </Canvas>
                <View style={[styles.car, { left: pts.a.x - 6, top: pts.a.y - CAR * 0.5 }]}>
                    <Kart driver={supervisor} level={level} width={CAR} still={reduced} />
                </View>
            </View>
        </Animated.View>
    );
}

const styles = StyleSheet.create({
    root: { ...StyleSheet.absoluteFill, zIndex: 20, backgroundColor: V4.red },
    head: { alignItems: 'center', paddingTop: 150, paddingHorizontal: 28 },
    title: { ...T.title, fontSize: 26, lineHeight: 34, color: V4.onRed, textAlign: 'center' },
    lineSlot: { height: 24, marginTop: 10, alignItems: 'center', justifyContent: 'center' },
    line: { ...T.body, color: '#FFFFFFDB', textAlign: 'center' },
    stage: { height: STAGE, marginTop: 24 },
    car: { position: 'absolute' },
});
