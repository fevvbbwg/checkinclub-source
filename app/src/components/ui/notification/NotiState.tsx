import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import Card from '@components/v4/Card';
import Press from '@components/v4/Press';
import { R4, T, V4 } from '@/constants/v4';

/** 알림을 불러오지 못했을 때 — 목록 자리에 그대로 띄우고 다시 시도할 수 있게 한다 */
export function NotiError({ onRetry, busy }: { onRetry: () => void; busy?: boolean }) {
    return (
        <Animated.View entering={FadeIn.duration(200)}>
            <Card style={styles.card}>
                <View style={styles.icon}>
                    <Ionicons name="cloud-offline-outline" size={22} color={V4.red} />
                </View>
                <Text style={styles.title}>알림을 불러오지 못했어요</Text>
                <Text style={styles.sub}>네트워크 상태를 확인하고 다시 시도해 주세요.</Text>
                <Press scale={0.94} onPress={onRetry} disabled={busy} style={[styles.btn, busy && styles.btnBusy]}>
                    <Text style={styles.btnText}>{busy ? '불러오는 중...' : '다시 시도'}</Text>
                </Press>
            </Card>
        </Animated.View>
    );
}

/** 알림이 하나도 없을 때 */
export function NotiEmpty({ title, sub, art }: { title: string; sub?: string; art?: React.ReactNode }) {
    return (
        <Animated.View entering={FadeIn.duration(200)} style={styles.empty}>
            {art ?? (
                <View style={styles.emptyIcon}>
                    <Ionicons name="notifications-off-outline" size={26} color={V4.ink3} />
                </View>
            )}
            <Text style={styles.title}>{title}</Text>
            {!!sub && <Text style={styles.sub}>{sub}</Text>}
        </Animated.View>
    );
}

const styles = StyleSheet.create({
    card: { alignItems: 'center', gap: 6, paddingVertical: 28 },
    icon: {
        width: 48, height: 48, borderRadius: 24, backgroundColor: V4.redSoft,
        alignItems: 'center', justifyContent: 'center', marginBottom: 6,
    },
    title: { ...T.h, color: V4.ink, textAlign: 'center' },
    sub: { ...T.small, color: V4.ink3, textAlign: 'center' },
    btn: { marginTop: 12, backgroundColor: V4.red, borderRadius: R4.full, paddingHorizontal: 20, paddingVertical: 10 },
    btnBusy: { opacity: 0.6 },
    btnText: { ...T.btn, color: V4.onRed },

    empty: { alignItems: 'center', justifyContent: 'center', paddingVertical: 56, gap: 6 },
    emptyIcon: {
        width: 56, height: 56, borderRadius: 28, backgroundColor: V4.surface,
        alignItems: 'center', justifyContent: 'center', marginBottom: 8,
    },
});
