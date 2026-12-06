import React from 'react';
import { StyleProp, StyleSheet, Switch, Text, View, ViewStyle } from 'react-native';
import { FadeInDown } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';

import Card from '@components/v4/Card';
import Press from '@components/v4/Press';
import { R4, T, V4 } from '@/constants/v4';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

/** 설정 화면 카드들이 차례로 올라온다 */
export const rise = (i: number) => FadeInDown.delay(60 + i * 60).springify().damping(18);

/** 카드 밖 섹션 제목. 아이콘을 주면 앞에 색 아이콘이 붙는다 */
export function SectionTitle({ title, icon, color = V4.red }: { title: string; icon?: IconName; color?: string }) {
    return (
        <View style={styles.secRow}>
            {!!icon && <Ionicons name={icon} size={18} color={color} />}
            <Text style={styles.sec}>{title}</Text>
        </View>
    );
}

/** 카드 안 섹션 제목 */
export function CardTitle({ title, icon, color = V4.red }: { title: string; icon?: IconName; color?: string }) {
    return (
        <View style={[styles.secRow, styles.cardTitle]}>
            {!!icon && <Ionicons name={icon} size={20} color={color} />}
            <Text style={styles.sec}>{title}</Text>
        </View>
    );
}

/** 줄들을 담는 흰 카드 — 줄 사이 선은 카드 안쪽 여백만큼 들어간다 */
export function SettingsCard({ children, style }: { children?: React.ReactNode; style?: StyleProp<ViewStyle> }) {
    return <Card padding={0} style={[styles.card, style]}>{children}</Card>;
}

/** 옅게 물든 아이콘 칸 */
export function IconTile({ icon, color = V4.ink, size = 36 }: { icon: IconName; color?: string; size?: number }) {
    const tinted = color !== V4.ink;
    return (
        <View
            style={[
                styles.tile,
                { width: size, height: size, borderRadius: size * 0.32 },
                tinted && { backgroundColor: color + '1F' },
            ]}
        >
            <Ionicons name={icon} size={Math.round(size * 0.5)} color={color} />
        </View>
    );
}

export function SettingRow({
    title,
    sub,
    left,
    right,
    chevron,
    first,
    onPress,
    disabled,
    danger,
}: {
    title: string;
    sub?: string;
    left?: React.ReactNode;
    right?: React.ReactNode;
    chevron?: boolean;
    /** 카드 첫 줄은 위 선을 긋지 않는다 */
    first?: boolean;
    onPress?: () => void;
    disabled?: boolean;
    danger?: boolean;
}) {
    const body = (
        <>
            {left}
            <View style={styles.flex}>
                <Text style={[styles.title, danger && styles.danger]}>{title}</Text>
                {!!sub && <Text style={styles.sub}>{sub}</Text>}
            </View>
            {right}
            {chevron && <Ionicons name="chevron-forward" size={16} color={V4.ink2} />}
        </>
    );
    const style = [styles.row, !first && styles.line];
    if (onPress) {
        return (
            <Press scale={0.98} onPress={onPress} disabled={disabled} style={[style, disabled && styles.off]}>
                {body}
            </Press>
        );
    }
    return <View style={style}>{body}</View>;
}

export function Toggle({
    value,
    onValueChange,
    disabled,
}: {
    value: boolean;
    onValueChange: (v: boolean) => void;
    disabled?: boolean;
}) {
    return (
        <Switch
            value={value}
            onValueChange={onValueChange}
            disabled={disabled}
            trackColor={{ true: V4.red, false: V4.surface2 }}
            ios_backgroundColor={V4.surface2}
        />
    );
}

/** 오른쪽 값 글자 */
export function Value({ text, strong }: { text: string; strong?: boolean }) {
    return <Text style={[styles.value, strong && styles.valueStrong]}>{text}</Text>;
}

/** 점 하나 + 상태 글자 */
export function StatusDot({ text, color = V4.ok }: { text: string; color?: string }) {
    return (
        <View style={styles.status}>
            <View style={[styles.dot, { backgroundColor: color }]} />
            <Text style={[styles.statusText, { color }]}>{text}</Text>
        </View>
    );
}

const styles = StyleSheet.create({
    flex: { flex: 1 },
    secRow: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 2, marginTop: 6, marginBottom: -2 },
    cardTitle: { marginTop: 6, marginBottom: 2, paddingHorizontal: 0 },
    sec: { ...T.h, fontFamily: 'WantedSans-Bold', color: V4.ink },

    card: { paddingHorizontal: 16, paddingVertical: 6 },
    row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 58, paddingVertical: 10 },
    line: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: V4.line },
    off: { opacity: 0.5 },
    title: { ...T.bodyB, color: V4.ink },
    danger: { color: V4.red },
    sub: { ...T.small, color: V4.ink3, marginTop: 1 },

    tile: { backgroundColor: V4.surface, alignItems: 'center', justifyContent: 'center' },

    value: { ...T.body, color: V4.ink2 },
    valueStrong: { fontFamily: 'WantedSans-Bold', color: V4.ink },

    status: { flexDirection: 'row', alignItems: 'center', gap: 5 },
    dot: { width: 8, height: 8, borderRadius: R4.full },
    statusText: { ...T.small, fontFamily: 'WantedSans-SemiBold' },
});
