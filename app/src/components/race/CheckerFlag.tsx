import React, { useEffect } from 'react';
import { StyleProp, StyleSheet, ViewStyle } from 'react-native';
import { Canvas, Circle, Group, Rect } from '@shopify/react-native-skia';
import { Easing, useDerivedValue, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

const COLS = 5;
const ROWS = 4;
const INK = '#26262B';

/**
 * 결승선 체커 깃발. 칸을 세로 줄 단위로 사인파를 따라 위아래로 밀어 펄럭이게 한다 —
 * 깃대에 가까운 줄은 덜, 끝으로 갈수록 크게.
 */
export default function CheckerFlag({ size = 70, style }: { size?: number; style?: StyleProp<ViewStyle> }) {
    const t = useSharedValue(0);
    useEffect(() => {
        t.value = withRepeat(withTiming(1, { duration: 900, easing: Easing.linear }), -1, false);
    }, [t]);

    const k = size / 70;
    const cell = 9;
    const x0 = 12;
    const y0 = 6;

    return (
        <Canvas style={StyleSheet.flatten([{ width: size, height: size * 1.25 }, style])}>
            <Group transform={[{ scale: k }]}>
                {/* 깃대 */}
                <Rect x={8} y={2} width={3.4} height={82} color={INK} />
                <Circle cx={9.7} cy={3} r={3.4} color="#F0283C" />
                {Array.from({ length: COLS }).map((_, c) => (
                    <Column key={c} c={c} t={t} x={x0 + c * cell} y0={y0} cell={cell} />
                ))}
            </Group>
        </Canvas>
    );
}

function Column({ c, t, x, y0, cell }: { c: number; t: any; x: number; y0: number; cell: number }) {
    const wave = useDerivedValue(() => {
        const amp = 1 + c * 1.1;
        return [{ translateY: Math.sin((t.value + c * 0.18) * Math.PI * 2) * amp }];
    });
    // 끝으로 갈수록 살짝 어둡게 — 천이 접혀 그늘이 지는 쪽
    const shade = useDerivedValue(() => 0.86 + 0.14 * Math.cos((t.value + c * 0.18) * Math.PI * 2));
    return (
        <Group transform={wave} opacity={shade}>
            {Array.from({ length: ROWS }).map((_, r) => (
                <Rect key={r} x={x} y={y0 + r * cell} width={cell} height={cell} color={(r + c) % 2 ? '#FFFFFF' : INK} />
            ))}
            <Rect x={x} y={y0} width={cell} height={ROWS * cell} color="#000000" opacity={0.06} />
        </Group>
    );
}
