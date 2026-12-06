import React, { useEffect, useId } from 'react';
import { StyleProp, View, ViewStyle } from 'react-native';
import Animated, {
    Easing,
    useAnimatedStyle,
    useReducedMotion,
    useSharedValue,
    withDelay,
    withRepeat,
    withTiming,
} from 'react-native-reanimated';
import { isDarkPalette } from '@/constants/colorRemap';
import Svg, { Circle, Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

/** 상태 화면의 그림. 시안의 입체 아이콘을 그대로 옮겼다 — 면 하나에 비스듬한 그라디언트 하나 */
export type ArtName = 'flag' | 'target' | 'bolt' | 'plug' | 'heat' | 'doc' | 'spark';

const TONES = {
    C: ['#F5264A', '#FF7A50'],
    B: ['#4DA8FF', '#7C8CFF'],
    Y: ['#FFB020', '#FF7A50'],
    V: ['#9B6BFF', '#E05AA8'],
    G: ['#16C28A', '#3BB2E8'],
} as const;

const TONE_OF: Record<ArtName, keyof typeof TONES> = {
    flag: 'G', target: 'C', bolt: 'Y', plug: 'B', heat: 'G', doc: 'C', spark: 'V',
};

const HEAT: [number, number, number][] = [
    [0, 0, 0.3], [1, 0, 0.7], [2, 0, 1], [0, 1, 0.8], [1, 1, 0.35], [2, 1, 0.6], [0, 2, 1], [1, 2, 0.8], [2, 2, 0.3],
];

function Shape({ name, fill, fill2 }: { name: ArtName; fill: string; fill2: string }) {
    switch (name) {
        case 'flag':
            return (
                <>
                    <Rect x="9" y="4" width="4" height="40" rx="2" fill={isDarkPalette() ? '#E6E6EA' : '#14141A'} />
                    <Path fill={fill} d="M13 6c8-4 14 4 24 0v20c-10 4-16-4-24 0z" />
                </>
            );
        case 'target':
            return (
                <>
                    <Circle cx="24" cy="24" r="20" fill={fill} />
                    <Circle cx="24" cy="24" r="13.5" fill="#FFFFFF" />
                    <Circle cx="24" cy="24" r="8" fill={fill} />
                </>
            );
        case 'bolt':
            return <Path fill={fill} d="M27 3 9 27h12l-3 18 21-27H27z" />;
        case 'plug':
            return <Path fill={fill} d="M16 4h4v10h8V4h4v10h3v8a11 11 0 0 1-9 11v11h-4V33a11 11 0 0 1-9-11v-8h3z" />;
        case 'heat':
            return (
                <>
                    {HEAT.map(([x, y, o]) => (
                        <Rect key={`${x}${y}`} x={6 + x * 13} y={6 + y * 13} width="10" height="10" rx="3" fill={fill} opacity={o} />
                    ))}
                </>
            );
        case 'doc':
            return (
                <>
                    <Rect x="9" y="4" width="30" height="40" rx="7" fill={fill} />
                    <Rect x="16" y="14" width="16" height="3.5" rx="1.7" fill="#FFFFFF" />
                    <Rect x="16" y="22" width="16" height="3.5" rx="1.7" fill="#FFFFFF" />
                    <Rect x="16" y="30" width="10" height="3.5" rx="1.7" fill="#FFFFFF" />
                </>
            );
        case 'spark':
            return (
                <>
                    <Path fill={fill} d="M22 6c1.8 10 5 13.2 15 15-10 1.8-13.2 5-15 15-1.8-10-5-13.2-15-15 10-1.8 13.2-5 15-15z" />
                    <Path fill={fill2} d="M38 28c.8 4.5 2 5.7 6.5 6.5-4.5.8-5.7 2-6.5 6.5-.8-4.5-2-5.7-6.5-6.5 4.5-.8 5.7-2 6.5-6.5z" />
                </>
            );
    }
}

/** 아이콘 하나. float 이면 천천히 위아래로 떠 있다 */
export function StateIcon({
    name,
    size = 56,
    float = false,
    delay = 0,
    style,
}: {
    name: ArtName;
    size?: number;
    float?: boolean;
    delay?: number;
    style?: StyleProp<ViewStyle>;
}) {
    const id = useId().replace(/:/g, '');
    const reduced = useReducedMotion();
    const t = useSharedValue(0);
    const [a, b] = TONES[TONE_OF[name]];

    useEffect(() => {
        if (!float || reduced) return;
        t.value = withDelay(delay, withRepeat(withTiming(1, { duration: 1800, easing: Easing.inOut(Easing.sin) }), -1, true));
    }, [float, reduced, delay, t]);

    const bob = useAnimatedStyle(() => ({ transform: [{ translateY: -4 * t.value }] }));

    return (
        <Animated.View style={[{ width: size, height: size }, bob, style]}>
            <Svg width={size} height={size} viewBox="0 0 48 48">
                <Defs>
                    <LinearGradient id={`g${id}`} x1="0" y1="0" x2="1" y2="1">
                        <Stop offset="0" stopColor={a} />
                        <Stop offset="1" stopColor={b} />
                    </LinearGradient>
                    <LinearGradient id={`y${id}`} x1="0" y1="0" x2="1" y2="1">
                        <Stop offset="0" stopColor={TONES.Y[0]} />
                        <Stop offset="1" stopColor={TONES.Y[1]} />
                    </LinearGradient>
                </Defs>
                <G>
                    <Shape name={name} fill={`url(#g${id})`} fill2={`url(#y${id})`} />
                </G>
            </Svg>
        </Animated.View>
    );
}

/** 빈 화면 머리의 세 아이콘 — 크기를 줄여 가며 나란히, 살짝씩 다른 박자로 뜬다 */
export function StateHero({ names, size = 64 }: { names: ArtName[]; size?: number }) {
    return (
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 10 }}>
            {names.map((n, i) => (
                <StateIcon key={`${n}${i}`} name={n} size={Math.round(size * Math.pow(0.76, i))} float delay={i * 260} />
            ))}
        </View>
    );
}
