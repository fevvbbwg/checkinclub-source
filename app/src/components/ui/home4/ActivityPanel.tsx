import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import Card from '@components/v4/Card';
import Press from '@components/v4/Press';
import checkInService from '@services/checkinService';
import crewService from '@services/CrewService';
import notificationService from '@services/notificationService';
import type { CheckInFeedItem } from '@/types/goal';
import { R4, T, V4 } from '@/constants/v4';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

const ACTIVITY_EVENT_TYPES = ['GOAL_CREATED', 'CREW_CREATED', 'COURSE_DESIGNED'];
const DONE_ST = ['COMPLETED', 'SUCCESS', 'VERIFIED'];

function fmtDate(s?: string) {
    if (!s) return '';
    const d = new Date(s);
    if (isNaN(d.getTime())) return s;
    return `${d.getMonth() + 1}월 ${d.getDate()}일`;
}

function eventIcon(type: string): IconName {
    if (type === 'CREW_CREATED') return 'people';
    if (type === 'COURSE_DESIGNED') return 'flash';
    return 'flag';
}

/** 활동 탭 — 내 활동 내역 + 크루 최근 활동. */
export default function ActivityPanel() {
    const [feed, setFeed] = useState<CheckInFeedItem[]>([]);
    const [events, setEvents] = useState<any[]>([]);
    const [crewActs, setCrewActs] = useState<any[]>([]);
    const [busy, setBusy] = useState(true);

    useEffect(() => {
        let alive = true;
        (async () => {
            setBusy(true);
            try {
                const f = await checkInService.getCheckInFeed('ALL');
                if (alive) setFeed(Array.isArray(f) ? f : []);
            } catch { if (alive) setFeed([]); }

            try {
                const ns = await notificationService.getNotifications();
                const evs = (Array.isArray(ns) ? ns : []).filter((n: any) => ACTIVITY_EVENT_TYPES.includes(n.type));
                if (alive) setEvents(evs);
            } catch { if (alive) setEvents([]); }

            try {
                const crews = await crewService.getMyCrews();
                if (crews && crews.length > 0) {
                    const feeds = await Promise.all(
                        crews.slice(0, 5).map((c: any) => crewService.getCrewFeed(c.crewId).catch(() => [])),
                    );
                    const merged = feeds.flat().filter(Boolean);
                    merged.sort((a: any, b: any) =>
                        String(b?.checkinTime ?? b?.checkinDate ?? '').localeCompare(
                            String(a?.checkinTime ?? a?.checkinDate ?? ''),
                        ),
                    );
                    if (alive) setCrewActs(merged.slice(0, 8));
                } else if (alive) {
                    setCrewActs([]);
                }
            } catch { if (alive) setCrewActs([]); }

            if (alive) setBusy(false);
        })();
        return () => { alive = false; };
    }, []);

    const recent = useMemo(() => {
        const checkins = feed.map((it) => ({
            key: `c${it.checkInId}`,
            done: DONE_ST.includes(it.status),
            event: false,
            title: it.actionTitle,
            meta: `${it.goalTitle ? `${it.goalTitle} · ` : ''}${fmtDate(it.checkinDate)}`,
            dist: it.distanceEarned > 0 ? it.distanceEarned : 0,
            time: String(it.checkinDate ?? ''),
            icon: (DONE_ST.includes(it.status) ? 'checkmark' : 'flash') as IconName,
        }));
        const evs = events.map((n: any) => ({
            key: `n${n.id}`,
            done: true,
            event: true,
            title: n.title,
            meta: n.body ?? '',
            dist: 0,
            time: String(n.createdAt ?? ''),
            icon: eventIcon(n.type),
        }));
        return [...checkins, ...evs].sort((a, b) => b.time.localeCompare(a.time)).slice(0, 8);
    }, [feed, events]);

    if (busy) {
        return (
            <Card style={styles.busy}>
                <ActivityIndicator color={V4.red} />
            </Card>
        );
    }

    return (
        <>
            <Card padding={0}>
                <Text style={styles.title}>최근 활동</Text>

                {recent.length === 0 ? (
                    <Text style={styles.empty}>아직 활동 내역이 없어요. 첫 체크인을 시작해보세요.</Text>
                ) : (
                    recent.map((it, i) => (
                        <View key={it.key} style={[styles.row, i > 0 && styles.divider]}>
                            <View style={[styles.dot, it.event && styles.dotEvent, !it.done && styles.dotOff]}>
                                <Ionicons name={it.icon} size={14} color={it.event ? V4.red : V4.onRed} />
                            </View>
                            <View style={styles.flex}>
                                <Text style={styles.rowTitle} numberOfLines={1}>{it.title}</Text>
                                {!!it.meta && <Text style={styles.rowMeta} numberOfLines={1}>{it.meta}</Text>}
                            </View>
                            {it.dist > 0 && <Text style={styles.dist}>+{it.dist}m</Text>}
                        </View>
                    ))
                )}
            </Card>

            <Card padding={0}>
                <View style={styles.head}>
                    <Text style={[styles.title, styles.titleInline]}>크루 소식</Text>
                    <Press
                        scale={0.92}
                        onPress={() => router.push('/crew/FindCrewScreen' as any)}
                        style={styles.moreRow}
                    >
                        <Text style={styles.more}>크루 보기</Text>
                        <Ionicons name="chevron-forward" size={14} color={V4.ink3} />
                    </Press>
                </View>

                {crewActs.length === 0 ? (
                    <Text style={styles.empty}>크루 활동 소식이 아직 없어요.</Text>
                ) : (
                    <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={styles.hScroll}
                    >
                        {crewActs.map((c, i) => {
                            const done = DONE_ST.includes(c.status);
                            const name = c.nickname || c.username || '멤버';
                            return (
                                <View key={i} style={styles.crewCard}>
                                    <View style={styles.crewHead}>
                                        <View style={styles.avatar}>
                                            <Text style={styles.avatarText}>{name.slice(0, 1)}</Text>
                                        </View>
                                        <Text style={styles.crewName} numberOfLines={1}>{name}</Text>
                                        {done && <Ionicons name="checkmark-circle" size={18} color={V4.red} />}
                                    </View>
                                    <Text style={styles.crewAction} numberOfLines={2}>
                                        {c.actionTitle || c.goalTitle || '체크인'}
                                    </Text>
                                    <Text style={styles.crewMeta} numberOfLines={1}>{fmtDate(c.checkinDate)}</Text>
                                </View>
                            );
                        })}
                    </ScrollView>
                )}
            </Card>
        </>
    );
}

const styles = StyleSheet.create({
    flex: { flex: 1 },
    busy: { alignItems: 'center', paddingVertical: 32 },

    head: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
        paddingRight: 18,
    },
    title: { ...T.h, color: V4.ink, paddingHorizontal: 18, paddingTop: 18, paddingBottom: 8 },
    titleInline: { paddingBottom: 12 },
    moreRow: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingTop: 6 },
    more: { ...T.small, color: V4.ink3 },
    empty: { ...T.body, color: V4.ink3, paddingHorizontal: 18, paddingBottom: 20 },

    row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18, paddingVertical: 13 },
    divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: V4.line },
    dot: {
        width: 30, height: 30, borderRadius: 15, backgroundColor: V4.red,
        alignItems: 'center', justifyContent: 'center',
    },
    dotEvent: { backgroundColor: V4.redSoft },
    dotOff: { backgroundColor: V4.ink4 },
    rowTitle: { ...T.bodyB, color: V4.ink },
    rowMeta: { ...T.small, color: V4.ink3, marginTop: 2 },
    dist: { ...T.caption, color: V4.red },

    hScroll: { paddingHorizontal: 18, paddingBottom: 18, gap: 10 },
    crewCard: {
        width: 172, backgroundColor: V4.surface,
        borderRadius: R4.md, padding: 14, gap: 8,
    },
    crewHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    avatar: {
        width: 28, height: 28, borderRadius: 14, backgroundColor: V4.bg,
        alignItems: 'center', justifyContent: 'center',
    },
    avatarText: { ...T.caption, color: V4.ink2 },
    crewName: { flex: 1, ...T.bodyB, fontSize: 14, color: V4.ink },
    crewAction: { ...T.small, color: V4.ink2 },
    crewMeta: { ...T.caption, color: V4.ink3 },
});
