import React from 'react';
import { Platform, Pressable, PressableProps, StyleProp, ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { Spring } from '@/constants/v4';

const APressable = Animated.createAnimatedComponent(Pressable);

export type HapticKind = 'light' | 'medium' | 'select' | 'success' | 'none';

export function haptic(kind: HapticKind = 'light') {
    if (kind === 'none' || Platform.OS === 'web') return;
    if (kind === 'success') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        return;
    }
    if (kind === 'select') {
        Haptics.selectionAsync().catch(() => {});
        return;
    }
    Haptics.impactAsync(
        kind === 'medium' ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light,
    ).catch(() => {});
}

interface PressProps extends Omit<PressableProps, 'style'> {
    style?: StyleProp<ViewStyle>;
    /** 눌렸을 때 줄어드는 비율. 큰 카드일수록 덜 줄인다 */
    scale?: number;
    haptic?: HapticKind;
    children?: React.ReactNode;
}

/**
 * v4 의 모든 탭 대상. 누르는 순간 스프링으로 살짝 줄어들고, 떼면 한 번 넘쳤다가 돌아온다.
 * 투명도로 반응하던 TouchableOpacity 대신 크기로 반응한다 — Arc 가 그렇다.
 */
export default function Press({
    style,
    scale = 0.96,
    haptic: kind = 'light',
    onPressIn,
    onPressOut,
    onPress,
    disabled,
    children,
    ...rest
}: PressProps) {
    const s = useSharedValue(1);
    const anim = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));

    return (
        <APressable
            {...rest}
            disabled={disabled}
            onPressIn={(e) => {
                s.value = withSpring(scale, Spring.snappy);
                onPressIn?.(e);
            }}
            onPressOut={(e) => {
                s.value = withSpring(1, Spring.bouncy);
                onPressOut?.(e);
            }}
            onPress={(e) => {
                haptic(kind);
                onPress?.(e);
            }}
            style={[style, anim]}
        >
            {children}
        </APressable>
    );
}
