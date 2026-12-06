import React from 'react';
import { StyleProp, StyleSheet, TextStyle, View, ViewStyle } from 'react-native';
import Animated, { FadeOutUp, LinearTransition, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import { Spring } from '@/constants/v4';

/**
 * 값이 바뀌면 바뀐 글자만 아래에서 올라오고, 앞부분이 같은 글자는 그 자리에 그대로 있다.
 * Arc Search 의 Scroll Morph — "공통 접두사는 가만히, 바뀌는 꼬리만 움직인다".
 * 처음 그려질 때는 글자마다 조금씩 늦게 굴러 들어온다.
 */
export default function MorphText({
    value,
    style,
    containerStyle,
    stagger = 40,
}: {
    value: string | number;
    style?: StyleProp<TextStyle>;
    containerStyle?: StyleProp<ViewStyle>;
    stagger?: number;
}) {
    const chars = String(value).split('');

    return (
        <View style={[styles.row, containerStyle]}>
            {chars.map((ch, i) => (
                <Animated.Text
                    // 같은 자리 · 같은 글자면 키가 같아서 움직이지 않는다
                    key={`${i}:${ch}`}
                    entering={rollIn(i * stagger)}
                    exiting={FadeOutUp.duration(140)}
                    layout={LinearTransition.springify().damping(20).stiffness(260)}
                    style={style}
                >
                    {ch}
                </Animated.Text>
            ))}
        </View>
    );
}

function rollIn(delay: number) {
    return () => {
        'worklet';
        return {
            initialValues: { opacity: 0, transform: [{ translateY: 14 }, { scale: 0.86 }] },
            animations: {
                opacity: withDelay(delay, withTiming(1, { duration: 180 })),
                transform: [
                    { translateY: withDelay(delay, withSpring(0, Spring.bouncy)) },
                    { scale: withDelay(delay, withSpring(1, Spring.bouncy)) },
                ],
            },
        };
    };
}

const styles = StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'flex-end' },
});
