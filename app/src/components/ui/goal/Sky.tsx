import React from 'react';
import { StyleProp, StyleSheet, useWindowDimensions, View, ViewStyle } from 'react-native';
import { Canvas, Circle, LinearGradient, RadialGradient, Rect, vec } from '@shopify/react-native-skia';
import { V4 } from '@/constants/v4';

// 노을 하늘 — 위는 빨강, 아래로 갈수록 자주 · 보라로 저문다
const DUSK = [V4.red, '#E23D7E', '#B04FD8', '#9A5CF2'];

/**
 * 레이스 결과 · 완주 · 설계 중 화면의 바탕. 빨강에서 보라로 내려오고,
 * 오른쪽 위에 살구빛이 번진다. 다크 모드에서도 색이 그대로라 흰 글자가 늘 읽힌다.
 */
export default function Sky({ height, rounded = 0, style }: {
    /** 비우면 화면 높이 전체 */
    height?: number;
    /** 아래쪽 모서리 둥글기 — 결과 화면 머리처럼 카드가 겹쳐 올라올 때 */
    rounded?: number;
    style?: StyleProp<ViewStyle>;
}) {
    const { width: W, height: SH } = useWindowDimensions();
    const H = height ?? SH;
    return (
        <View
            pointerEvents="none"
            style={[
                styles.wrap,
                { height: H, borderBottomLeftRadius: rounded, borderBottomRightRadius: rounded },
                style,
            ]}
        >
            <Canvas style={StyleSheet.absoluteFill}>
                <Rect x={0} y={0} width={W} height={H}>
                    <LinearGradient start={vec(0, 0)} end={vec(W * 0.3, H)} colors={DUSK} />
                </Rect>
                <Circle cx={W * 0.95} cy={H * 0.08} r={W * 0.75}>
                    <RadialGradient c={vec(W * 0.95, H * 0.08)} r={W * 0.75} colors={['rgba(255,138,91,0.85)', 'rgba(255,138,91,0)']} />
                </Circle>
                <Circle cx={W * 0.45} cy={H * 1.02} r={W * 0.8}>
                    <RadialGradient c={vec(W * 0.45, H * 1.02)} r={W * 0.8} colors={['rgba(140,96,255,0.55)', 'rgba(140,96,255,0)']} />
                </Circle>
            </Canvas>
        </View>
    );
}

const styles = StyleSheet.create({
    wrap: { position: 'absolute', top: 0, left: 0, right: 0, overflow: 'hidden' },
});
