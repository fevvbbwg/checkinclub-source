import React, { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import NotificationRow from '@components/ui/notification/NotificationRow';
import { dayBucket, inGroup, NOTI_GROUPS, NotiGroup } from '@components/ui/notification/notiMeta';
import notificationService from '@services/notificationService';
import { NotiEmpty, NotiError } from '@components/ui/notification/NotiState';
import { AppNotification } from '@/types/notification';
import Screen from '@components/v4/Screen';
import Card from '@components/v4/Card';
import Chip from '@components/v4/Chip';
import Press from '@components/v4/Press';
import Supervisor from '@components/supervisor/Supervisor';
import { useSupervisor } from '@/context/SupervisorContext';
import { T, V4 } from '@/constants/v4';

const BUCKET_ORDER: Array<ReturnType<typeof dayBucket>> = ['오늘', '이전 7일', '지난 알림'];

export default function NotificationScreen() {
    const { supervisor } = useSupervisor();
    const [items, setItems] = useState<AppNotification[]>([]);
    const [loading, setLoading] = useState(true);
    const [failed, setFailed] = useState(false);
    const [group, setGroup] = useState<NotiGroup>('ALL');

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

    const unread = items.filter((n) => !n.read).length;

    const grouped = useMemo(() => {
        const map: Record<string, AppNotification[]> = {};
        const list = [...items]
            .filter((n) => inGroup(n.type, group))
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        for (const n of list) {
            const b = dayBucket(n.createdAt);
            (map[b] ??= []).push(n);
        }
        return map;
    }, [items, group]);
    const buckets = BUCKET_ORDER.filter((b) => grouped[b]?.length);

    // 아직 안 읽은 가장 최근 리포트 알림은 목록 위에 크게 띄운다 (AI 가 쓴 요약이 한눈에 보이게)
    const spotlight = useMemo(() => {
        if (group !== 'ALL' && group !== 'AI') return null;
        return [...items]
            .filter((n) => n.type === 'AI_REPORT' && !n.read && !!n.link)
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0] ?? null;
    }, [items, group]);

    const markRead = (item: AppNotification) => {
        if (item.read) return;
        setItems((prev) => prev.map((n) => (n.id === item.id ? { ...n, read: true } : n)));
        notificationService.markRead(item.id);
    };

    const onPress = (item: AppNotification) => {
        markRead(item);
        if (item.link) router.push(item.link as any);
    };

    const markAll = () => {
        setItems((prev) => prev.map((n) => ({ ...n, read: true })));
        notificationService.markAllRead();
    };

    return (
        <Screen
            showBack
            aura
            title="알림"
            subtitle={failed && items.length === 0 ? undefined : unread > 0 ? `안 읽은 알림 ${unread}개` : items.length > 0 ? '모든 알림을 확인했어요' : undefined}
            right={unread > 0 ? (
                <Press scale={0.92} haptic="select" onPress={markAll} hitSlop={10} style={styles.readAll}>
                    <Text style={styles.readAllText}>모두 읽음</Text>
                </Press>
            ) : undefined}
        >
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chips} contentContainerStyle={styles.chipRow}>
                {NOTI_GROUPS.map((g) => (
                    <Chip key={g.key} label={g.label} active={group === g.key} onPress={() => setGroup(g.key)} />
                ))}
            </ScrollView>

            {failed && <NotiError onRetry={load} busy={loading} />}

            {loading && items.length === 0 && !failed ? (
                <View style={styles.center}>
                    <ActivityIndicator color={V4.red} />
                </View>
            ) : failed && items.length === 0 ? null : items.length === 0 ? (
                // 알림이 없으면 감독관이 꾸벅꾸벅 존다
                <NotiEmpty
                    art={<Supervisor config={supervisor} size={120} mood="sleepy" />}
                    title="아직 도착한 알림이 없어요"
                    sub="체크인 · 크루 소식 · 리포트가 오면 여기에 모여요"
                />
            ) : (
                <Animated.View key={group} entering={FadeIn.duration(200)} style={styles.list}>
                    {spotlight && (
                        <Animated.View entering={FadeInDown.springify().damping(18)}>
                            <Press scale={0.98} haptic="select" onPress={() => onPress(spotlight)} style={styles.spot} accessibilityRole="link">
                                <View style={styles.spotHead}>
                                    <Ionicons name="sparkles" size={14} color={V4.red} />
                                    <Text style={styles.spotEyebrow}>새 AI 리포트</Text>
                                </View>
                                <Text style={styles.spotTitle}>{spotlight.title}</Text>
                                <Text style={styles.spotBody} numberOfLines={3}>{spotlight.body}</Text>
                                <View style={styles.spotCta}>
                                    <Text style={styles.spotCtaText}>리포트 보기</Text>
                                    <Ionicons name="arrow-forward" size={14} color={V4.red} />
                                </View>
                            </Press>
                        </Animated.View>
                    )}
                    {buckets.length === 0 && (
                        <View style={styles.center}>
                            <Ionicons name="file-tray-outline" size={30} color={V4.ink4} />
                            <Text style={styles.emptyText}>이 갈래의 알림이 없어요</Text>
                        </View>
                    )}
                    {buckets.map((b, bi) => (
                        <Animated.View key={b} entering={FadeInDown.delay(60 + bi * 70).springify().damping(18)} style={styles.bucket}>
                            <Text style={styles.bucketLabel}>{b}</Text>
                            <Card padding={0}>
                                {grouped[b].map((n, i) => (
                                    <NotificationRow key={n.id} item={n} onPress={onPress} onLater={markRead} divider={i > 0} />
                                ))}
                            </Card>
                        </Animated.View>
                    ))}
                    <Press
                        scale={0.97}
                        onPress={() => router.push('/notification/NotificationArchiveScreen' as any)}
                        style={styles.archive}
                    >
                        <Text style={styles.archiveText}>알림 아카이브 전체 보기</Text>
                    </Press>
                </Animated.View>
            )}
        </Screen>
    );
}

const styles = StyleSheet.create({
    readAll: { minHeight: 40, justifyContent: 'center', paddingHorizontal: 4 },
    readAllText: { ...T.bodyB, color: V4.ink },
    chips: { marginHorizontal: -20, marginTop: -6, flexGrow: 0 },
    chipRow: { paddingHorizontal: 20, gap: 6 },
    list: { gap: 18 },
    center: { alignItems: 'center', justifyContent: 'center', paddingVertical: 60, gap: 14 },
    emptyText: { ...T.body, color: V4.ink3 },
    bucket: { gap: 10 },
    bucketLabel: { ...T.h, color: V4.ink, marginLeft: 2 },
    spot: {
        padding: 16, borderRadius: 18, gap: 6,
        backgroundColor: 'rgba(245,38,74,0.08)', borderWidth: 1, borderColor: 'rgba(245,38,74,0.18)',
    },
    spotHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    spotEyebrow: { ...T.small, color: V4.red, fontFamily: 'WantedSans-SemiBold' },
    spotTitle: { ...T.h, color: V4.ink },
    spotBody: { ...T.body, color: V4.ink2, lineHeight: 20 },
    spotCta: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
    spotCtaText: { ...T.bodyB, color: V4.red },
    archive: { alignItems: 'center', justifyContent: 'center', minHeight: 48 },
    archiveText: { ...T.bodyB, color: V4.ink },
});
