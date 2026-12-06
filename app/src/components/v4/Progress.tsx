import React, { useEffect, useState } from 'react';
import { LayoutChangeEvent, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Spring, V4 } from '@/constants/v4';

let seq = 0;

/** 진행률 바. 처음 그려질 때 0 에서 스프링으로 차오른다. */
export default function Progress({
    percent,
    height = 8,
    delay = 0,
    track = V4.surface2,
    style,
}: {
    percent: number;
    height?: number;
    delay?: number;
    track?: string;
    style?: StyleProp<ViewStyle>;
}) {
    const id = React.useMemo(() => `v4bar${seq++}`, []);
    const clamped = Math.max(0, Math.min(100, percent || 0));
    const [trackW, setTrackW] = useState(0);
    const w = useSharedValue(0);

    // 퍼센트 문자열로 폭을 움직이면 스프링이 제대로 안 먹는다 — 트랙 길이를 재서 픽셀로 움직인다
    useEffect(() => {
        if (trackW <= 0) return;
        w.value = withDelay(delay, withSpring((trackW * clamped) / 100, Spring.gentle));
    }, [clamped, delay, trackW, w]);

    const fill = useAnimatedStyle(() => ({ width: Math.max(0, w.value) }));

    const onLayout = (e: LayoutChangeEvent) => setTrackW(e.nativeEvent.layout.width);

    return (
        <View
            onLayout={onLayout}
            style={[styles.track, { height, borderRadius: height / 2, backgroundColor: track }, style]}
        >
            {/* 그라디언트는 트랙 전체 길이로 깔아 두고, 채움이 그걸 잘라 보여준다.
                채움 폭에 맞춰 SVG 를 늘이면 처음 폭 0 에서 크기가 굳어 버린다 */}
            <Animated.View style={[styles.fill, { borderRadius: height / 2 }, fill]}>
                {trackW > 0 && (
                    <Svg width={trackW} height={height}>
                        <Defs>
                            <LinearGradient id={id} x1="0" y1="0" x2="1" y2="0">
                                <Stop offset="0" stopColor={V4.red} />
                                <Stop offset="1" stopColor={V4.coral} />
                            </LinearGradient>
                        </Defs>
                        <Rect width={trackW} height={height} fill={`url(#${id})`} />
                    </Svg>
                )}
            </Animated.View>
        </View>
    );
}

const styles = StyleSheet.create({
    track: { width: '100%', overflow: 'hidden' },
    fill: { height: '100%', overflow: 'hidden' },
});
