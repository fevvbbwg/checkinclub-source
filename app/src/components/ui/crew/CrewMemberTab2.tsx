import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';

import Card from '@components/v4/Card';
import Button from '@components/v4/Button';
import Sheet from '@components/v4/Sheet';
import { R4, T, V4 } from '@/constants/v4';
import { dayKeyOf, kstToday, MemberFace, Pill, rise, Row, StatTiles } from './CrewKit';

function actionsOf(member: any) {
    return (member.courseActions ?? []).slice().sort(
        (a: any, b: any) => (a.sequenceOrder ?? 0) - (b.sequenceOrder ?? 0),
    );
}

function todayProgressOf(member: any) {
    const actions = actionsOf(member);
    const total = actions.length;
    const done = actions.filter((a: any) => a.isCompleted ?? a.completed).length;
    return { done, total, pct: total ? Math.round((done / total) * 100) : 0 };
}

const dayDiff = (from: string, to: string) =>
    Math.round((new Date(`${to}T00:00:00Z`).getTime() - new Date(`${from}T00:00:00Z`).getTime()) / 86400000);

export default function CrewMemberTab2(props: any) {
    const members = props.members ?? [];
    const leaderboard = props.leaderboard ?? [];
    const feeds = props.feeds ?? [];
    const getFullImageUrl = props.getFullImageUrl;
    const myUserId: number | undefined = props.myUserId;

    const [selected, setSelected] = useState<any | null>(null);

    const rankInfoOf = useMemo(
        () => (m: any) => {
            const e = leaderboard.find((x: any) => x.userId === m.id || x.nickname === m.name);
            return e ? { rate: Math.round(e.completionRate ?? e.progress ?? 0), rank: e.rank } : null;
        },
        [leaderboard],
    );

    // 피드에 남은 마지막 체크인 날짜 — 쉬는 중인 멤버를 날수로 보여준다
    const lastDayOf = useMemo(() => {
        const map = new Map<string, string>();
        feeds.forEach((f: any) => {
            const key = String(f.userId ?? f.nickname ?? '');
            const d = dayKeyOf(f.checkinTime ?? f.checkinDate);
            if (d && (!map.get(key) || map.get(key)! < d)) map.set(key, d);
        });
        return (m: any) => map.get(String(m.id)) ?? map.get(String(m.name)) ?? null;
    }, [feeds]);

    const sorted = [...members].sort((a, b) => {
        const ra = rankInfoOf(a)?.rate ?? -1;
        const rb = rankInfoOf(b)?.rate ?? -1;
        if ((a.role === 'LEADER') !== (b.role === 'LEADER')) return a.role === 'LEADER' ? -1 : 1;
        if (rb !== ra) return rb - ra;
        return todayProgressOf(b).pct - todayProgressOf(a).pct;
    });

    const statusOf = (m: any) => {
        const t = todayProgressOf(m);
        if (t.total > 0 && t.done >= t.total) return { text: '오늘 체크인 완료', done: true };
        if (t.done > 0) return { text: `오늘 ${t.done} / ${t.total}`, done: false };
        if (t.total === 0) return { text: '코스 설계 전', done: false };
        const last = lastDayOf(m);
        const gap = last ? dayDiff(last, kstToday()) : 0;
        if (gap >= 2) return { text: `${gap}일째 쉬는 중`, done: false };
        return { text: `오늘 0 / ${t.total}`, done: false };
    };

    return (
        <View style={styles.root}>
            <Text style={styles.eyebrow}>멤버 {members.length}명</Text>

            {members.length === 0 ? (
                <Card style={styles.empty}>
                    <Ionicons name="people-outline" size={30} color={V4.ink4} />
                    <Text style={styles.emptyText}>아직 멤버가 없어요.</Text>
                </Card>
            ) : (
                <Card padding={18} style={styles.listCard}>
                    {sorted.map((m, i) => {
                        const s = statusOf(m);
                        const isLeader = m.role === 'LEADER';
                        return (
                            <Animated.View key={m.id ?? i} entering={rise(i)}>
                                <Row
                                    first={i === 0}
                                    onPress={() => setSelected(m)}
                                    left={
                                        <MemberFace
                                            uri={getFullImageUrl?.(m.profileImageUrl)}
                                            seed={m.id ?? m.name}
                                            me={m.id != null && m.id === myUserId}
                                            size={46}
                                        />
                                    }
                                    title={m.name ?? '멤버'}
                                    sub={isLeader ? `리더 · ${s.text}` : s.text}
                                    right={<Pill label={s.done ? '완료' : '대기'} tone={s.done ? 'ok' : 'plain'} />}
                                />
                            </Animated.View>
                        );
                    })}
                </Card>
            )}

            <MemberDetailSheet
                member={selected}
                info={selected ? rankInfoOf(selected) : null}
                me={selected?.id != null && selected.id === myUserId}
                avatar={selected ? getFullImageUrl?.(selected.profileImageUrl) : null}
                onClose={() => setSelected(null)}
            />
        </View>
    );
}

function MemberDetailSheet({ member, info, avatar, me, onClose }: any) {
    if (!member) return null;
    const actions = actionsOf(member);
    const isLeader = member.role === 'LEADER';
    const t = todayProgressOf(member);
    const rate = info?.rate ?? t.pct;
    const today = t.total === 0 ? '-' : t.done >= t.total ? '완료' : t.done > 0 ? `${t.done}/${t.total}` : '대기';

    return (
        <Sheet visible onClose={onClose} height={0.7}>
            {(close) => (
                <View style={styles.flex}>
                    <View style={styles.profileRow}>
                        <MemberFace uri={avatar} seed={member.id ?? member.name} me={me} size={68} />
                        <View style={styles.flex}>
                            {isLeader ? <View style={styles.badge}><Pill label="크루장" /></View> : null}
                            <Text style={styles.bigName} numberOfLines={1}>{member.name}</Text>
                            <Text style={styles.roleText}>{isLeader ? '크루를 이끄는 레이서' : '함께 달리는 레이서'}</Text>
                        </View>
                    </View>

                    <StatTiles
                        onCard
                        items={[
                            { value: info?.rank ? `${info.rank}위` : '-', label: '크루 순위' },
                            { value: `${rate}%`, label: '수행률' },
                            { value: today, label: '오늘 체크인' },
                        ]}
                    />

                    <View style={styles.course}>
                        <Text style={styles.courseTitle}>코스 행동</Text>
                        <ScrollView style={styles.flex} showsVerticalScrollIndicator={false}>
                            {actions.length === 0 ? (
                                <Text style={styles.emptyText}>등록된 행동이 없어요.</Text>
                            ) : (
                                actions.map((a: any, idx: number) => {
                                    const done = a.isCompleted ?? a.completed;
                                    return (
                                        <Animated.View key={idx} entering={rise(idx)}>
                                            <Row
                                                first={idx === 0}
                                                title={a.title}
                                                sub={a.kind === 'MEASUREMENT' ? '측정형' : '노력형'}
                                                right={done ? <Pill label="오늘 완료" tone="acc" /> : <Text style={styles.wait}>대기</Text>}
                                                style={styles.courseRow}
                                            />
                                        </Animated.View>
                                    );
                                })
                            )}
                        </ScrollView>
                    </View>

                    <Button label="닫기" variant="secondary" onPress={close} style={styles.closeBtn} />
                </View>
            )}
        </Sheet>
    );
}

const styles = StyleSheet.create({
    root: { gap: 10 },
    flex: { flex: 1 },

    eyebrow: { ...T.bodyB, color: V4.ink2, paddingHorizontal: 4 },
    listCard: { paddingVertical: 6 },
    empty: { alignItems: 'center', gap: 10, paddingVertical: 32 },
    emptyText: { ...T.body, color: V4.ink3, textAlign: 'center', paddingVertical: 10 },

    profileRow: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 18 },
    badge: { alignSelf: 'flex-start', marginBottom: 4 },
    bigName: { ...T.title, fontSize: 21, lineHeight: 28, color: V4.ink },
    roleText: { ...T.small, color: V4.ink3, marginTop: 2 },

    course: {
        flex: 1, marginTop: 12, backgroundColor: V4.surface, borderRadius: R4.card, borderCurve: 'continuous',
        paddingHorizontal: 18, paddingTop: 16, paddingBottom: 6,
    },
    courseTitle: { ...T.h, fontFamily: 'WantedSans-Bold', color: V4.ink, marginBottom: 4 },
    courseRow: { borderTopColor: V4.surface2 },
    wait: { ...T.bodyB, color: V4.ink2 },

    closeBtn: { marginTop: 14, height: 56 },
});
