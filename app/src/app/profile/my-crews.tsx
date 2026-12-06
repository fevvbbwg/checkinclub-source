import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Image, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import crewService, { CrewMyListResponse } from '@services/CrewService';
import { resolveImageUrl } from '@utils/image';
import Screen from '@components/v4/Screen';
import Card from '@components/v4/Card';
import Button from '@components/v4/Button';
import Press from '@components/v4/Press';
import IconButton from '@components/v4/IconButton';
import { R4, T, V4 } from '@/constants/v4';

const STATUS: Record<string, { label: string; tone: 'ok' | 'red' | 'off' }> = {
    RECRUITING: { label: '모집중', tone: 'red' },
    IN_PROGRESS: { label: '활동중', tone: 'ok' },
    COMPLETED: { label: '종료', tone: 'off' },
};

const rise = (i: number) => FadeInDown.delay(60 + Math.min(i, 8) * 60).springify().damping(18).stiffness(170);

function StatusChip({ status }: { status?: string }) {
    const m = STATUS[status ?? 'RECRUITING'] ?? STATUS.RECRUITING;
    return (
        <View style={[styles.status, m.tone === 'ok' && styles.statusOk, m.tone === 'off' && styles.statusOff]}>
            <Text style={[styles.statusText, m.tone === 'ok' && styles.statusTextOk, m.tone === 'off' && styles.statusTextOff]}>
                {m.label}
            </Text>
        </View>
    );
}

export default function MyCrewsScreen() {
    const [loading, setLoading] = useState(true);
    const [crews, setCrews] = useState<CrewMyListResponse[]>([]);

    useEffect(() => {
        let alive = true;
        (async () => {
            try {
                const data = await crewService.getMyCrews();
                if (alive) setCrews(Array.isArray(data) ? data : []);
            } catch {
                if (alive) setCrews([]);
            } finally {
                if (alive) setLoading(false);
            }
        })();
        return () => { alive = false; };
    }, []);

    const open = (crewId: number) =>
        router.push({ pathname: '/crew/DetailCrewScreen', params: { id: String(crewId) } });

    return (
        <Screen
            showBack
            aura
            title="내 크루 목록"
            right={<IconButton icon="add" onPress={() => router.push('/crew/CreateCrewScreen' as any)} />}
        >
            {loading ? (
                <View style={styles.center}>
                    <ActivityIndicator color={V4.red} />
                </View>
            ) : crews.length === 0 ? (
                <Animated.View entering={rise(0)}>
                    <Card style={styles.empty}>
                        <Ionicons name="people-outline" size={30} color={V4.ink4} />
                        <Text style={styles.emptyText}>아직 참여 중인 크루가 없어요</Text>
                        <Button label="크루 둘러보기" onPress={() => router.push('/crew/FindCrewScreen' as any)} style={styles.emptyBtn} />
                    </Card>
                </Animated.View>
            ) : (
                <>
                    <Animated.View entering={rise(0)}>
                        <Text style={styles.eyebrow}>{`참여 중인 크루 ${crews.length}개`}</Text>
                    </Animated.View>
                    <Animated.View entering={rise(1)}>
                        <Card padding={0}>
                            {crews.map((c, i) => (
                                <Press
                                    key={c.crewId}
                                    scale={0.98}
                                    onPress={() => open(c.crewId)}
                                    style={[styles.row, i > 0 && styles.divider]}
                                >
                                    {c.coverImageUrl ? (
                                        <Image source={{ uri: resolveImageUrl(c.coverImageUrl) }} style={styles.cover} />
                                    ) : (
                                        <View style={[styles.cover, styles.coverEmpty]}>
                                            <Text style={styles.coverText}>{String(c.crewName ?? '?').slice(0, 1)}</Text>
                                        </View>
                                    )}
                                    <View style={styles.flex}>
                                        <Text style={styles.crewName} numberOfLines={1}>{c.crewName}</Text>
                                        <Text style={styles.sub} numberOfLines={1}>
                                            {[c.isLeader ? '리더' : null, `멤버 ${c.currentMembersCount}`, c.progress ? `달성 ${c.progress}` : null]
                                                .filter(Boolean).join(' · ')}
                                        </Text>
                                    </View>
                                    <StatusChip status={c.status} />
                                </Press>
                            ))}
                        </Card>
                    </Animated.View>
                    <Animated.View entering={rise(2)}>
                        <Press scale={0.96} onPress={() => router.push('/crew/FindCrewScreen' as any)} style={styles.browse}>
                            <Text style={styles.browseText}>크루 둘러보기</Text>
                        </Press>
                    </Animated.View>
                </>
            )}
        </Screen>
    );
}

const styles = StyleSheet.create({
    flex: { flex: 1 },
    center: { alignItems: 'center', paddingVertical: 60 },

    empty: { alignItems: 'center', gap: 10, paddingVertical: 32 },
    emptyText: { ...T.body, color: V4.ink3 },
    emptyBtn: { marginTop: 8, alignSelf: 'stretch' },

    eyebrow: { ...T.bodyB, color: V4.ink2 },

    row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 16 },
    divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: V4.line },
    cover: { width: 44, height: 44, borderRadius: 22, backgroundColor: V4.surface },
    coverEmpty: { alignItems: 'center', justifyContent: 'center', backgroundColor: V4.redSoft },
    coverText: { ...T.bodyB, color: V4.red },
    crewName: { ...T.h, color: V4.ink },
    sub: { ...T.small, color: V4.ink3, marginTop: 2 },

    status: { borderRadius: R4.full, paddingHorizontal: 10, paddingVertical: 4, backgroundColor: V4.redSoft },
    statusOk: { backgroundColor: 'rgba(31,175,98,0.12)' },
    statusOff: { backgroundColor: V4.surface },
    statusText: { ...T.caption, color: V4.red },
    statusTextOk: { color: V4.ok },
    statusTextOff: { color: V4.ink3 },

    browse: { alignSelf: 'center', paddingHorizontal: 20, paddingVertical: 10 },
    browseText: { ...T.bodyB, color: V4.ink },
});
