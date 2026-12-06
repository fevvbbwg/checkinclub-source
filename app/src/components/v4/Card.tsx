import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import Press from './Press';
import { R4, S4, V4 } from '@/constants/v4';

/**
 * 회보라 바탕 위에 뜨는 흰 카드. 테두리 없이 그림자만 은은하게.
 * `tone="soft"` 는 회색 면 — 카드 안의 보조 블록이나 흰 카드 사이에 쉼표를 둘 때.
 * onPress 를 주면 눌림 스프링이 붙는다.
 */
export default function Card({
    tone = 'white',
    padding = 18,
    onPress,
    style,
    children,
}: {
    tone?: 'white' | 'soft' | 'red';
    padding?: number;
    onPress?: () => void;
    style?: StyleProp<ViewStyle>;
    children?: React.ReactNode;
}) {
    const body = [
        styles.base,
        tone === 'soft' && styles.soft,
        tone === 'red' && styles.red,
        { padding },
        style,
    ];

    if (onPress) {
        return (
            <Press onPress={onPress} scale={0.98} style={body}>
                {children}
            </Press>
        );
    }
    return <View style={body}>{children}</View>;
}

const styles = StyleSheet.create({
    base: {
        backgroundColor: V4.bg,
        borderRadius: R4.card,
        borderCurve: 'continuous',
        ...S4.card,
    },
    soft: {
        backgroundColor: V4.surface,
                shadowOpacity: 0,
        elevation: 0,
    },
    red: {
        backgroundColor: V4.redSoft,
                shadowOpacity: 0,
        elevation: 0,
    },
});
