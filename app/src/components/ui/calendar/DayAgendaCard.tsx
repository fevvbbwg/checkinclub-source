import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import Card from '@components/v4/Card';
import Press from '@components/v4/Press';
import { useDayAgenda } from '@hooks/calendar/useDayAgenda';
import { AgendaItem, ScheduleOutcome } from '@/types/calendar';
import { R4, T, V4 } from '@/constants/v4';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

// 타임라인은 07:00~23:00 — 서버가 바쁜 정도를 재는 구간과 같다
const DAY_START = 7 * 60;
const DAY_SPAN = 16 * 60;

const OUTCOME: Record<ScheduleOutcome, { icon: IconName; color: string; label: string }> = {
    UPCOMING: { icon: 'time-outline', color: V4.ink3, label: '예정' },
    DONE: { icon: 'checkmark-circle', color: V4.ok, label: '완료' },
    MISSED: { icon: 'pause-circle-outline', color: V4.ink4, label: '놓침' },
};

const minutes = (hhmm: string) => {
    const [h, m] = hhmm.split(':').map(Number);
    return h * 60 + m;
};

const pct = (hhmm: string) => `${Math.min(100, Math.max(0, ((minutes(hhmm) - DAY_START) / DAY_SPAN) * 100))}%` as const;
const width = (start: string, end: string) =>
    `${Math.max(0.8, ((minutes(end) - minutes(start)) / DAY_SPAN) * 100)}%` as const;

const hours = (m: number) => (m % 60 === 0 ? `${m / 60}시간` : `${Math.floor(m / 60)}시간 ${m % 60}분`);

export default function DayAgendaCard({ date }: { date: string }) {
    const { connected, agenda, loading } = useDayAgenda(date);

    if (connected === null) return null;

    if (!connected) {
        return (
            <Press scale={0.98} onPress={() => router.push('/profile/calendar-settings' as any)}>
                <Card tone="soft" padding={16} style={styles.connect}>
                    <Ionicons name="calendar-outline" size={20} color={V4.red} />
                    <View style={styles.flex}>
                        <Text style={styles.title}>구글 캘린더 연결하기</Text>
                        <Text style={styles.sub}>내 일정과 실행 시간을 여기서 같이 볼 수 있어요</Text>
                    </View>
                    <Ionicons name="chevron-forward" size={16} color={V4.ink4} />
                </Card>
            </Press>
        );
    }

    const busy = agenda?.busy ?? [];
    const items = agenda?.items ?? [];

    return (
        <Card padding={0}>
            <View style={styles.head}>
                <Ionicons name="calendar" size={16} color={V4.ink} />
                <Text style={[styles.title, styles.flex]}>내 일정</Text>
                {loading ? (
                    <ActivityIndicator size="small" color={V4.ink3} />
                ) : agenda?.heavy ? (
                    <View style={styles.heavy}>
                        <Ionicons name="speedometer-outline" size={12} color={V4.red} />
                        <Text style={styles.heavyText}>감속 모드</Text>
                    </View>
                ) : (
                    <Text style={styles.sub}>개인 일정 {hours(agenda?.busyMinutes ?? 0)}</Text>
                )}
            </View>

            {/* 하루 막대 — 회색은 개인 일정, 빨강은 체크인클럽 실행 시간 */}
            <View style={styles.timeline}>
                <View style={styles.track}>
                    {busy.map((b) => (
                        <View key={`b${b.start}`} style={[styles.seg, styles.segBusy, { left: pct(b.start), width: width(b.start, b.end) }]} />
                    ))}
                    {items.map((i) => (
                        <View
                            key={`i${i.actionId}${i.start}`}
                            style={[
                                styles.seg,
                                i.outcome === 'DONE' ? styles.segDone : i.outcome === 'MISSED' ? styles.segMissed : styles.segRun,
                                { left: pct(i.start), width: width(i.start, i.end) },
                            ]}
                        />
                    ))}
                </View>
                <View style={styles.ticks}>
                    {['07', '11', '15', '19', '23'].map((t) => (
                        <Text key={t} style={styles.tick}>{t}</Text>
                    ))}
                </View>
            </View>

            {busy.length === 0 && items.length === 0 ? (
                <Text style={styles.empty}>이날은 비어 있어요.</Text>
            ) : (
                <>
                    {busy.map((b) => (
                        <View key={`rb${b.start}`} style={styles.row}>
                            <View style={[styles.dot, styles.segBusy]} />
                            <Text style={styles.time}>{b.start}–{b.end}</Text>
                            <Text style={[styles.rowText, styles.flex]}>개인 일정</Text>
                        </View>
                    ))}
                    {items.map((i) => (
                        <ItemRow key={`ri${i.actionId}${i.start}`} item={i} />
                    ))}
                </>
            )}
        </Card>
    );
}

function ItemRow({ item }: { item: AgendaItem }) {
    const o = OUTCOME[item.outcome];
    return (
        <View style={styles.row}>
            <View style={[styles.dot, item.outcome === 'DONE' ? styles.segDone : item.outcome === 'MISSED' ? styles.segMissed : styles.segRun]} />
            <Text style={styles.time}>{item.start}–{item.end}</Text>
            <Text style={[styles.rowText, styles.flex, item.outcome === 'MISSED' && styles.missedText]} numberOfLines={1}>
                {item.title}
            </Text>
            <Ionicons name={o.icon} size={16} color={o.color} />
            <Text style={[styles.outcome, { color: o.color }]}>{o.label}</Text>
        </View>
    );
}

const styles = StyleSheet.create({
    flex: { flex: 1 },
    connect: { flexDirection: 'row', alignItems: 'center', gap: 12 },

    head: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingTop: 16 },
    title: { ...T.bodyB, color: V4.ink },
    sub: { ...T.caption, color: V4.ink3 },
    heavy: {
        flexDirection: 'row', alignItems: 'center', gap: 4,
        backgroundColor: V4.redSoft, borderRadius: R4.full, paddingHorizontal: 10, paddingVertical: 4,
    },
    heavyText: { ...T.caption, color: V4.red },

    timeline: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 6 },
    track: { height: 14, borderRadius: 7, backgroundColor: V4.surface, overflow: 'hidden' },
    seg: { position: 'absolute', top: 0, bottom: 0, borderRadius: 7 },
    segBusy: { backgroundColor: V4.ink4 },
    segRun: { backgroundColor: V4.red },
    segDone: { backgroundColor: V4.ok },
    segMissed: { backgroundColor: V4.surface2 },
    ticks: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
    tick: { ...T.caption, color: V4.ink4 },

    row: {
        flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 11,
        borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: V4.line,
    },
    dot: { width: 8, height: 8, borderRadius: 4 },
    time: { ...T.caption, color: V4.ink3, width: 84 },
    rowText: { ...T.small, color: V4.ink },
    missedText: { color: V4.ink3, textDecorationLine: 'line-through' },
    outcome: { ...T.caption },
    empty: { ...T.small, color: V4.ink3, paddingHorizontal: 16, paddingVertical: 14 },
});
