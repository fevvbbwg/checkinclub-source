import React, { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import NotificationRow from '@components/ui/notification/NotificationRow';
import { inGroup, NOTI_GROUPS, NotiGroup } from '@components/ui/notification/notiMeta';
import notificationService from '@services/notificationService';
import { NotiEmpty, NotiError } from '@components/ui/notification/NotiState';
import { AppNotification } from '@/types/notification';
import Screen from '@components/v4/Screen';
import Card from '@components/v4/Card';
import Chip from '@components/v4/Chip';
import Press from '@components/v4/Press';
import { R4, T, V4 } from '@/constants/v4';

const PAGE = 40;

export default function NotificationArchiveScreen() {
    const [items, setItems] = useState<AppNotification[]>([]);
    const [loading, setLoading] = useState(true);
    const [failed, setFailed] = useState(false);
    const [group, setGroup] = useState<NotiGroup>('ALL');
    const [limit, setLimit] = useState(PAGE);

    const load = useCallback(async () => {
        setLoading(true);
        try {
            setItems(await notificationService.getNotifications());
            setFailed(false);
        } catch {
            setFailed(true);
        } finally {
            setLoading(false);
        }
    }, []);

    useFocusEffect(
        useCallback(() => {
            load();
        }, [load])
    );

    const filtered = useMemo(
        () => items.filter((n) => inGroup(n.type, group)).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
        [items, group],
    );

    const onPress = (item: AppNotification) => {
        if (!item.read) {
            setItems((prev) => prev.map((n) => (n.id === item.id ? { ...n, read: true } : n)));
            notificationService.markRead(item.id);
        }
        if (item.link) router.push(item.link as any);
    };

    return (
        <Screen showBack aura title="알림 아카이브" subtitle={failed && items.length === 0 ? undefined : `총 ${filtered.length}개`}>
            <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.filterRow}
                style={styles.filterScroll}
            >
                {NOTI_GROUPS.map((g) => (
                    <Chip key={g.key} label={g.label} active={group === g.key} onPress={() => { setLimit(PAGE); setGroup(g.key); }} />
                ))}
            </ScrollView>

            {failed && <NotiError onRetry={load} busy={loading} />}

            {loading && items.length === 0 && !failed ? (
                <View style={styles.center}><ActivityIndicator color={V4.red} /></View>
            ) : failed && items.length === 0 ? null : items.length === 0 ? (
                <NotiEmpty title="보관된 알림이 없어요" sub="받은 알림은 여기에 차곡차곡 쌓여요" />
            ) : filtered.length === 0 ? (
                <View style={styles.center}>
                    <Ionicons name="file-tray-outline" size={30} color={V4.ink4} />
                    <Text style={styles.emptyText}>이 갈래의 알림이 없어요</Text>
                </View>
            ) : (
                <Animated.View key={group} entering={FadeIn.duration(200)}>
                    <Card padding={0}>
                        {filtered.slice(0, limit).map((n, i) => (
                            <Animated.View key={n.id} entering={i < 8 ? FadeInDown.delay(i * 50).springify().damping(18) : undefined}>
                                <NotificationRow item={n} onPress={onPress} divider={i > 0} compact />
                            </Animated.View>
                        ))}
                    </Card>
                    {filtered.length > limit && (
                        <Press scale={0.97} onPress={() => setLimit((v) => v + PAGE)} style={styles.more}>
                            <Text style={styles.moreText}>더 보기 · {filtered.length - limit}개</Text>
                        </Press>
                    )}
                </Animated.View>
            )}
        </Screen>
    );
}

const styles = StyleSheet.create({
    filterScroll: { marginHorizontal: -20, marginTop: -6, flexGrow: 0 },
    filterRow: { paddingHorizontal: 20, gap: 6 },
    center: { alignItems: 'center', justifyContent: 'center', paddingVertical: 60, gap: 12 },
    emptyText: { ...T.body, color: V4.ink3 },
    more: {
        alignItems: 'center', justifyContent: 'center', minHeight: 46, marginTop: 14,
        borderRadius: R4.full, backgroundColor: V4.bg,
    },
    moreText: { ...T.small, color: V4.ink2 },
});
