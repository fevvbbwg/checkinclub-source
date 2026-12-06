import React from 'react';
import { Insets, StyleProp, StyleSheet, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Glass from './Glass';
import Press, { HapticKind } from './Press';
import { R4, V4 } from '@/constants/v4';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

/**
 * 화면 위쪽의 둥근 유리 버튼 — 뒤로 · 닫기 · 알림 · 설정.
 * 빛(Aura) 위에 떠 있어서 뒤가 비쳐 보이는 투명한 유리를 쓴다.
 */
export default function IconButton({
    icon,
    onPress,
    color = V4.ink,
    size = 40,
    haptic,
    hitSlop = 8,
    style,
}: {
    icon: IconName;
    onPress?: () => void;
    color?: string;
    size?: number;
    haptic?: HapticKind;
    hitSlop?: number | Insets;
    style?: StyleProp<ViewStyle>;
}) {
    return (
        <Press onPress={onPress} scale={0.88} haptic={haptic} hitSlop={hitSlop} style={style}>
            <Glass clear interactive radius={R4.full} style={[styles.btn, { width: size, height: size }]}>
                <Ionicons name={icon} size={Math.round(size * 0.52)} color={color} />
            </Glass>
        </Press>
    );
}

const styles = StyleSheet.create({
    btn: { alignItems: 'center', justifyContent: 'center' },
});
