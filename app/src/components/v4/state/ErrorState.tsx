import React from 'react';
import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import Animated, { FadeInDown, useReducedMotion } from 'react-native-reanimated';
import Button from '@components/v4/Button';
import { ArtName, StateIcon } from './StateArt';
import { T, V4 } from '@/constants/v4';

/**
 * 불러오기 실패. 무엇을 못 불러왔는지 제목에 적고, 할 수 있는 건 '다시 시도' 하나만 둔다.
 * fill 이면 화면 한가운데를 차지한다 — 화면 전체가 실패했을 때.
 */
export default function ErrorState({
    title,
    body = '잠시 후 다시 시도해 주세요.',
    onRetry,
    retryLabel = '다시 시도',
    retrying = false,
    art = 'plug',
    fill = false,
    style,
}: {
    title: string;
    body?: string;
    onRetry?: () => void;
    retryLabel?: string;
    retrying?: boolean;
    art?: ArtName;
    fill?: boolean;
    style?: StyleProp<ViewStyle>;
}) {
    const reduced = useReducedMotion();
    const rise = (i: number) => (reduced ? undefined : FadeInDown.delay(60 + i * 70).springify().damping(18).stiffness(170));

    return (
        <View style={[styles.wrap, fill && styles.fill, style]} accessibilityRole="alert">
            <Animated.View entering={rise(0)} style={styles.art}>
                <StateIcon name={art} size={72} float />
            </Animated.View>
            <Animated.View entering={rise(1)} style={styles.copy}>
                <Text style={styles.title}>{title}</Text>
                {!!body && <Text style={styles.body}>{body}</Text>}
            </Animated.View>
            {!!onRetry && (
                <Animated.View entering={rise(2)} style={styles.action}>
                    <Button label={retryLabel} loading={retrying} onPress={onRetry} />
                </Animated.View>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    wrap: { alignSelf: 'stretch', paddingVertical: 32, paddingHorizontal: 4 },
    fill: { flex: 1, justifyContent: 'center', paddingHorizontal: 20 },
    art: { alignItems: 'center', marginBottom: 18 },
    copy: { alignItems: 'center', gap: 8 },
    title: { ...T.title, color: V4.ink, textAlign: 'center' },
    body: { ...T.body, color: V4.ink2, textAlign: 'center' },
    action: { alignSelf: 'stretch', marginTop: 24 },
});
