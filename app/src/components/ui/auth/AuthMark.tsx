import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
    Easing,
    useAnimatedProps,
    useAnimatedStyle,
    useSharedValue,
    withDelay,
    withRepeat,
    withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { S4, V4 } from '@/constants/v4';

const AnimatedPath = Animated.createAnimatedComponent(Path);

// 체크 표시 길이 — 그려지는 연출에 쓴다 (viewBox 100 기준)
const CHECK = 'M30 52 L44 66 L71 36';
const CHECK_LENGTH = 62;

/**
 * 로그인 · 회원가입의 표식. 빨간 배지 안에서 체크가 그어지고,
 * hero 일 땐 점선 트랙 위로 점 하나가 천천히 돈다 — '체크인' 과 '레이스' 를 가장 적게 말하는 그림.
 */
export default function AuthMark({ size = 72, hero = false }: { size?: number; hero?: boolean }) {
    const draw = useSharedValue(0);
    const spin = useSharedValue(0);

    useEffect(() => {
        draw.value = withDelay(250, withTiming(1, { duration: 650, easing: Easing.out(Easing.cubic) }));
        if (hero) spin.value = withRepeat(withTiming(1, { duration: 9000, easing: Easing.linear }), -1, false);
    }, [draw, spin, hero]);

    const checkProps = useAnimatedProps(() => ({ strokeDashoffset: CHECK_LENGTH * (1 - draw.value) }));
    const orbit = useAnimatedStyle(() => ({ transform: [{ rotate: `${spin.value * 360}deg` }] }));

    const badge = hero ? size * 0.5 : size;
    const badgeView = (
        <View style={[styles.badge, S4.red, { width: badge, height: badge, borderRadius: badge * 0.3 }]}>
            <Svg width={badge} height={badge} viewBox="0 0 100 100">
                <Defs>
                    <LinearGradient id="mark" x1="0" y1="0" x2="1" y2="1">
                        <Stop offset="0" stopColor={V4.red} />
                        <Stop offset="1" stopColor={V4.coral} />
                    </LinearGradient>
                </Defs>
                <Rect x="0" y="0" width="100" height="100" rx="30" fill="url(#mark)" />
                <AnimatedPath
                    d={CHECK}
                    stroke={V4.onRed}
                    strokeWidth={9}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    fill="none"
                    strokeDasharray={CHECK_LENGTH}
                    animatedProps={checkProps}
                />
            </Svg>
        </View>
    );

    if (!hero) return badgeView;

    return (
        <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
            <View style={[styles.halo, { width: size * 0.78, height: size * 0.78, borderRadius: size }]} />
            {/* 점선 트랙과 그 위를 도는 점 하나 */}
            <Animated.View style={[StyleSheet.absoluteFill, orbit]}>
                <Svg width={size} height={size} viewBox="0 0 100 100">
                    <Circle cx="50" cy="50" r="46" stroke={V4.red} strokeOpacity={0.22} strokeWidth={0.8} strokeDasharray="2 3" fill="none" />
                    <Circle cx="50" cy="4" r="2.6" fill={V4.red} />
                </Svg>
            </Animated.View>
            {badgeView}
        </View>
    );
}

const styles = StyleSheet.create({
    badge: { overflow: 'visible' },
    halo: { position: 'absolute', backgroundColor: V4.redSoft },
});
