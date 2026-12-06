import React, { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Card from '@components/v4/Card';
import Press from '@components/v4/Press';
import { CalendarSchedule, CalendarScheduleStatus } from '@/types/calendar';
import { R4, T, V4 } from '@/constants/v4';

const PREVIEW = 4;
const WEEKDAY = ['일', '월', '화', '수', '목', '금', '토'];

const STATUS: Record<CalendarScheduleStatus, { text: string; color: string }> = {
    DRAFT: { text: '미등록', color: V4.ink3 },
    PENDING: { text: '등록 대기', color: V4.ink3 },
    PROCESSING: { text: '등록 중', color: V4.ink3 },
    SYNCED: { text: '등록됨', color: V4.ok },
    FAILED: { text: '실패', color: V4.red },
    CANCELLED: { text: '취소됨', color: V4.ink4 },
};

// 서버 시각은 UTC Instant — 서울 기준으로 옮겨 읽는다
const toSeoul = (iso: string) => new Date(new Date(iso).getTime() + 9 * 60 * 60 * 1000);
const pad = (n: number) => String(n).padStart(2, '0');

const formatRange = (startsAt: string, endsAt: string) => {
    const s = toSeoul(startsAt);
    const e = toSeoul(endsAt);
    const day = `${s.getUTCMonth() + 1}/${s.getUTCDate()} (${WEEKDAY[s.getUTCDay()]})`;
    return `${day} ${pad(s.getUTCHours())}:${pad(s.getUTCMinutes())}–${pad(e.getUTCHours())}:${pad(e.getUTCMinutes())}`;
};

export function GoalScheduleCard({
    schedules,
    retrying,
    onRetry,
}: {
    schedules: CalendarSchedule[];
    retrying: boolean;
    onRetry: () => void;
}) {
    const [expanded, setExpanded] = useState(false);

    const now = Date.now();
    const upcoming = schedules.filter(s => s.status !== 'CANCELLED' && new Date(s.endsAt).getTime() > now);
    if (upcoming.length === 0) return null;

    const shown = expanded ? upcoming : upcoming.slice(0, PREVIEW);
    const canRetry = upcoming.some(s => s.status === 'FAILED' || s.status === 'DRAFT');

    return (
        <Card padding={0}>
            <View style={styles.header}>
                <Ionicons name="calendar-outline" size={16} color={V4.ink} />
                <Text style={styles.title}>캘린더 실행 일정</Text>
                <Text style={styles.count}>{upcoming.length}개</Text>
            </View>

            {shown.map(s => {
                const st = STATUS[s.status];
                return (
                    <View key={s.scheduleId} style={styles.row}>
                        <View style={styles.flex}>
                            <Text style={styles.rowTitle} numberOfLines={1}>{s.title}</Text>
                            <Text style={styles.rowSub}>{formatRange(s.startsAt, s.endsAt)}</Text>
                            {s.status === 'FAILED' && !!s.lastError && (
                                <Text style={styles.error} numberOfLines={2}>{s.lastError}</Text>
                            )}
                        </View>
                        <Text style={[styles.status, { color: st.color }]}>{st.text}</Text>
                    </View>
                );
            })}

            {(upcoming.length > PREVIEW || canRetry) && (
                <View style={styles.footer}>
                    {upcoming.length > PREVIEW ? (
                        <Press scale={0.96} onPress={() => setExpanded(v => !v)} style={styles.link}>
                            <Text style={styles.linkText}>{expanded ? '접기' : `${upcoming.length - PREVIEW}개 더 보기`}</Text>
                        </Press>
                    ) : <View />}
                    {canRetry && (
                        <Press scale={0.94} onPress={retrying ? undefined : onRetry} style={styles.retry}>
                            {retrying
                                ? <ActivityIndicator size="small" color={V4.onRed} />
                                : <Ionicons name="refresh" size={14} color={V4.onRed} />}
                            <Text style={styles.retryText}>다시 등록</Text>
                        </Press>
                    )}
                </View>
            )}
        </Card>
    );
}

const styles = StyleSheet.create({
    flex: { flex: 1 },

    header: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingTop: 16, paddingBottom: 6 },
    title: { ...T.bodyB, color: V4.ink, flex: 1 },
    count: { ...T.caption, color: V4.ink3 },

    row: {
        flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12,
        borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: V4.line,
    },
    rowTitle: { ...T.bodyB, color: V4.ink },
    rowSub: { ...T.small, color: V4.ink3, marginTop: 1 },
    error: { ...T.caption, color: V4.red, marginTop: 4 },
    status: { ...T.caption },

    footer: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
        paddingHorizontal: 16, paddingVertical: 12,
        borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: V4.line,
    },
    link: { paddingVertical: 4 },
    linkText: { ...T.caption, color: V4.ink3 },
    retry: {
        flexDirection: 'row', alignItems: 'center', gap: 4,
        backgroundColor: V4.red, borderRadius: R4.full, paddingHorizontal: 14, paddingVertical: 8,
    },
    retryText: { ...T.caption, color: V4.onRed },
});
