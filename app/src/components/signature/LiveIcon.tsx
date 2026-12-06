import React, { useEffect } from 'react';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
    Easing,
    interpolate,
    useAnimatedStyle,
    useReducedMotion,
    useSharedValue,
    withDelay,
    withTiming,
} from 'react-native-reanimated';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

/**
 * 아이콘마다 자기 동작이 하나씩 있다. 계속 돌지 않고 처음 보일 때와 누를 때 한 번만 움직인다.
 * - pop: 쪼그라들었다 튀어 오름 · rock: 좌우로 흔들 · grow: 아래에서 자라남 · lid: 뚜껑처럼 들썩
 * - wave: 깃발처럼 펄럭 · hop: 깡충 · drift: 옆으로 밀렸다 돌아옴 · bob: 두 번 끄덕 · spin: 한 바퀴 · beat: 두근 · flip: 종이 넘김
 */
export type LiveKind = 'pop' | 'rock' | 'grow' | 'lid' | 'wave' | 'hop' | 'drift' | 'bob' | 'spin' | 'beat' | 'flip';

const DUR: Record<LiveKind, number> = {
    pop: 550, rock: 700, grow: 650, lid: 700, wave: 900, hop: 600, drift: 700, bob: 800, spin: 750, beat: 700, flip: 700,
};

export default function LiveIcon({ name, size, color, kind, play = 0, delay = 0 }: {
    name: IconName;
    size: number;
    color: string;
    kind: LiveKind;
    /** 값이 바뀔 때마다 한 번 움직인다 */
    play?: number;
    delay?: number;
}) {
    const reduced = useReducedMotion();
    const k = useSharedValue(reduced ? 1 : 0);

    useEffect(() => {
        if (reduced) return;
        k.value = 0;
        k.value = withDelay(play === 0 ? delay : 0, withTiming(1, { duration: DUR[kind], easing: Easing.linear }));
    }, [play, reduced, kind, delay, k]);

    const style = useAnimatedStyle(() => {
        const t = k.value;
        // 마지막엔 모두 제자리(0)로 돌아온다
        switch (kind) {
            case 'pop':
                return { transform: [{ scale: interpolate(t, [0, 0.3, 0.7, 1], [1, 0.8, 1.18, 1]) }, { rotate: `${interpolate(t, [0, 0.3, 0.7, 1], [0, -8, 4, 0])}deg` }] };
            case 'rock':
                return { transform: [{ rotate: `${interpolate(t, [0, 0.2, 0.45, 0.7, 1], [0, -16, 12, -6, 0])}deg` }] };
            case 'grow':
                return { transform: [{ translateY: interpolate(t, [0, 0.5, 0.8, 1], [size * 0.3, -1, 0.5, 0]) }, { scaleY: interpolate(t, [0, 0.5, 0.8, 1], [0.4, 1.08, 0.97, 1]) }] };
            case 'lid':
                return { transform: [{ translateY: interpolate(t, [0, 0.35, 0.7, 1], [0, -5, 1, 0]) }, { rotate: `${interpolate(t, [0, 0.35, 0.7, 1], [0, -12, 3, 0])}deg` }] };
            case 'wave':
                return { transform: [{ skewY: `${interpolate(t, [0, 0.2, 0.4, 0.6, 0.8, 1], [0, 10, -8, 5, -2, 0])}deg` }, { rotate: `${interpolate(t, [0, 0.3, 1], [0, -4, 0])}deg` }] };
            case 'hop':
                return { transform: [{ translateY: interpolate(t, [0, 0.15, 0.5, 0.8, 1], [0, 1.5, -6, 0.5, 0]) }, { scaleX: interpolate(t, [0, 0.15, 0.5, 0.8, 1], [1, 1.1, 0.95, 1.05, 1]) }] };
            case 'drift':
                return { transform: [{ translateX: interpolate(t, [0, 0.4, 0.75, 1], [0, 4, -1, 0]) }, { rotate: `${interpolate(t, [0, 0.4, 1], [0, 6, 0])}deg` }] };
            case 'bob':
                return { transform: [{ translateY: interpolate(t, [0, 0.2, 0.4, 0.6, 0.8, 1], [0, -3, 0, -2, 0, 0]) }] };
            case 'spin':
                return { transform: [{ rotate: `${interpolate(t, [0, 0.85, 1], [0, 380, 360])}deg` }] };
            case 'beat':
                return { transform: [{ scale: interpolate(t, [0, 0.15, 0.28, 0.45, 0.6, 1], [1, 1.16, 0.97, 1.1, 1, 1]) }] };
            case 'flip':
                return { transform: [{ perspective: 200 }, { rotateY: `${interpolate(t, [0, 0.45, 1], [0, -50, 0])}deg` }] };
        }
        return {};
    });

    return (
        <Animated.View style={style}>
            <Ionicons name={name} size={size} color={color} />
        </Animated.View>
    );
}
