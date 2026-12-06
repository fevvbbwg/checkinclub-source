import React from 'react';
import { ActivityIndicator, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import Press from './Press';
import Glass, { hasLiquidGlass } from './Glass';
import { R4, S4, T, V4 } from '@/constants/v4';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

/**
 * 알약 버튼. iOS 26 에선 Liquid Glass — primary 는 빨강이 물든 유리, 나머지는 맑은 유리다.
 * 그 밖의 기기에선 primary 가 빨강 위로 산호빛이 비스듬히 번지는 면으로 그려진다.
 */
export default function Button({
    label,
    onPress,
    icon,
    variant = 'primary',
    disabled,
    loading,
    style,
}: {
    label: string;
    onPress?: () => void;
    icon?: IconName;
    variant?: 'primary' | 'secondary' | 'ghost';
    disabled?: boolean;
    loading?: boolean;
    style?: StyleProp<ViewStyle>;
}) {
    const off = disabled || loading;
    const fg = variant === 'primary' ? V4.onRed : V4.ink;

    return (
        <Press
            onPress={off ? undefined : onPress}
            haptic={variant === 'primary' ? 'medium' : 'light'}
            style={[
                styles.btn,
                variant === 'primary' && S4.red,
                variant === 'secondary' && styles.secondary,
                variant === 'ghost' && styles.ghost,
                hasLiquidGlass && styles.glassHost,
                off && styles.off,
                style,
            ]}
        >
            {/* 빨강은 면으로 직접 깔고 그 위에 유리를 얹는다 — 유리 물듦만 믿으면
                진입 애니메이션 중에 색이 빠져 버튼이 사라져 보일 때가 있다 */}
            {variant === 'primary' && <RedFill />}
            {hasLiquidGlass && (
                <Glass
                    clear={variant !== 'secondary'}
                    interactive
                    radius={R4.full}
                    style={StyleSheet.absoluteFill}
                />
            )}
            {loading ? (
                <ActivityIndicator color={fg} />
            ) : (
                <View style={styles.row}>
                    {icon && <Ionicons name={icon} size={18} color={fg} />}
                    <Text style={[styles.label, { color: fg }]}>{label}</Text>
                </View>
            )}
        </Press>
    );
}

let seq = 0;

function RedFill() {
    const id = React.useMemo(() => `v4btn${seq++}`, []);
    return (
        <View style={[StyleSheet.absoluteFill, styles.fill]} pointerEvents="none">
            <Svg width="100%" height="100%">
                <Defs>
                    <LinearGradient id={id} x1="0" y1="0" x2="1" y2="0.2">
                        <Stop offset="0" stopColor={V4.redDeep} />
                        <Stop offset="0.62" stopColor={V4.red} />
                        <Stop offset="1" stopColor={V4.coral} />
                    </LinearGradient>
                </Defs>
                <Rect width="100%" height="100%" fill={`url(#${id})`} />
            </Svg>
        </View>
    );
}

const styles = StyleSheet.create({
    btn: {
        height: 50,
        borderRadius: R4.full,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 22,
        backgroundColor: V4.red,
    },
    fill: { borderRadius: R4.full, overflow: 'hidden' },
    secondary: { backgroundColor: V4.surface },
    ghost: { backgroundColor: 'transparent', borderWidth: 1, borderColor: V4.line },
    // 유리가 바탕을 대신 칠하니 버튼 자체 바탕 · 테두리는 비운다
    glassHost: { borderWidth: 0 },
    off: { opacity: 0.4 },
    row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    label: { ...T.btn },
});
