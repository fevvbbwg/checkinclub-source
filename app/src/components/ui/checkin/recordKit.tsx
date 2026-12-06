import React from 'react';
import { Image, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Supervisor from '@components/supervisor/Supervisor';
import type { Mood } from '@components/supervisor/config';
import { useSupervisor } from '@/context/SupervisorContext';
import Aura from '@components/v4/Aura';
import Card from '@components/v4/Card';
import Press from '@components/v4/Press';
import { resolveImageUrl } from '@utils/image';
import { isDone } from '@utils/checkinInsights';
import type { CheckInFeedItem } from '@/types/goal';
import { R4, T, V4 } from '@/constants/v4';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

/* 기록 화면들이 함께 쓰는 작은 조각 — 날짜 글자, 상태 표시, 감독관 한마디 */

export const goalOf = (it: CheckInFeedItem) => it.goalTitle || it.actionTitle || '기타';
export const dayOf = (it: CheckInFeedItem) => (it.checkinDate || it.checkinTime || '').slice(0, 10);

/** '2026-11-05' → '11월 5일' */
export function md(date: string) {
    const [, m, d] = date.slice(0, 10).split('-').map(Number);
    return m && d ? `${m}월 ${d}일` : '';
}

/** checkinTime 의 시각 → '오후 12:42' */
export function clock(time?: string) {
    const hm = (time || '').slice(11, 16);
    if (!hm) return '';
    const [h, m] = hm.split(':').map(Number);
    const half = h < 12 ? '오전' : '오후';
    const h12 = h % 12 === 0 ? 12 : h % 12;
    return `${half} ${h12}:${String(m).padStart(2, '0')}`;
}

/** '11월 5일 · 오후 12:42' */
export const stamp = (it: CheckInFeedItem) => [md(dayOf(it)), clock(it.checkinTime)].filter(Boolean).join(' · ');

/** 앞에 붙는 'AI 피드백:' 머리말은 떼고 보여 준다 */
export const cleanFeedback = (s?: string) => (s ?? '').replace(/^AI\s*피드백\s*:\s*/, '').trim();

/** 첫 문장만 — 한 줄 요약 자리에 쓴다 */
export function firstSentence(s: string) {
    const m = s.match(/^.+?[.!?。](\s|$)/);
    return (m ? m[0] : s).trim();
}

const STATUS_LABEL: Record<string, string> = {
    COMPLETED: '완료',
    VERIFIED: '인증됨',
    APPROVED: '승인됨',
    SUCCESS: '완료',
    PENDING: '확인 중',
    REJECTED: '반려됨',
    FAILED: '실패',
    MISSED: '놓침',
};

export const statusLabel = (status: string) => STATUS_LABEL[status] ?? status;

export const feedbackHref = (it: CheckInFeedItem) => `/checkin/feedback?checkInId=${it.checkInId}`;
export const openFeedback = (it: CheckInFeedItem) => router.push(feedbackHref(it) as any);

/** '● 인증됨' — 끝낸 기록은 초록 점, 아니면 회색 점 */
export function StatusTag({ item }: { item: CheckInFeedItem }) {
    const ok = isDone(item);
    return (
        <View style={styles.status}>
            <View style={[styles.statusDot, ok && styles.statusDotOk]} />
            <Text style={[styles.statusText, ok && styles.statusTextOk]}>{statusLabel(item.status)}</Text>
        </View>
    );
}

/** 목록 왼쪽 사진. 사진이 없으면 유형 아이콘 */
export function Thumb({ item, size = 48 }: { item: CheckInFeedItem; size?: number }) {
    const uri = resolveImageUrl(item.proofImageUrl);
    const shape = { width: size, height: size, borderRadius: Math.round(size * 0.27) };
    if (uri) return <Image source={{ uri }} style={[styles.thumb, shape]} resizeMode="cover" />;
    const icon: IconName = item.actionKind === 'MEASUREMENT' ? 'stats-chart' : 'checkmark-done';
    return (
        <View style={[styles.thumb, styles.thumbEmpty, shape]}>
            <Ionicons name={icon} size={Math.round(size * 0.4)} color={V4.ink3} />
        </View>
    );
}

/** 감독관이 짧게 건네는 한마디 — 카드 없이 바탕 위에 */
export function CoachLine({ line, mood = 'idle', style }: { line: string; mood?: Mood; style?: StyleProp<ViewStyle> }) {
    const { supervisor } = useSupervisor();
    return (
        <View style={[styles.line, style]}>
            <Supervisor config={supervisor} size={44} mood={mood} still interactive={false} />
            <View style={styles.flex}>
                <Text style={styles.name} numberOfLines={1}>{supervisor.name} · AI 감독관</Text>
                <Text style={styles.lineText}>{line}</Text>
            </View>
        </View>
    );
}

/** 빛이 번지는 감독관 카드. 아래 버튼은 회색 알약 */
export function CoachCard({
    line,
    label,
    mood = 'idle',
    action,
    onAction,
    children,
    style,
}: {
    line: string;
    label?: string;
    mood?: Mood;
    action?: string;
    onAction?: () => void;
    children?: React.ReactNode;
    style?: StyleProp<ViewStyle>;
}) {
    const { supervisor } = useSupervisor();
    return (
        <Card padding={18} style={[styles.coach, style]}>
            <Aura height={170} strength={0.6} fade={V4.bg} />
            <View style={styles.coachHead}>
                <Supervisor config={supervisor} size={48} mood={mood} interactive={false} />
                <View style={styles.flex}>
                    <Text style={styles.name} numberOfLines={1}>{label ?? `${supervisor.name} · AI 감독관`}</Text>
                    <Text style={styles.coachText}>{line}</Text>
                </View>
            </View>
            {children}
            {!!action && (
                <Press scale={0.97} onPress={onAction} style={styles.coachBtn}>
                    <Text style={styles.coachBtnText}>{action}</Text>
                </Press>
            )}
        </Card>
    );
}

/** 카드 머리 — 색 아이콘 + 제목, 오른쪽 슬롯 */
export function CardHead({
    icon,
    color = V4.red,
    title,
    right,
}: {
    icon: IconName;
    color?: string;
    title: string;
    right?: React.ReactNode;
}) {
    return (
        <View style={styles.head}>
            <Ionicons name={icon} size={17} color={color} />
            <Text style={styles.headText} numberOfLines={1}>{title}</Text>
            {right}
        </View>
    );
}

/** 표에 한 줄 — '잘한 점  짧게라도 다시 시작했어요' */
export function KeyRow({ k, v }: { k: string; v: string }) {
    return (
        <View style={styles.kv}>
            <Text style={styles.kvKey}>{k}</Text>
            <Text style={styles.kvVal}>{v}</Text>
        </View>
    );
}

export function EmptyCard({ icon, title, sub }: { icon: IconName; title: string; sub?: string }) {
    return (
        <Card style={styles.empty}>
            <Ionicons name={icon} size={30} color={V4.ink4} />
            <Text style={styles.emptyText}>{title}</Text>
            {!!sub && <Text style={styles.emptySub}>{sub}</Text>}
        </Card>
    );
}

const styles = StyleSheet.create({
    flex: { flex: 1 },
    status: { flexDirection: 'row', alignItems: 'center', gap: 5 },
    statusDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: V4.ink4 },
    statusDotOk: { backgroundColor: V4.ok },
    statusText: { ...T.caption, color: V4.ink3 },
    statusTextOk: { color: V4.ok },

    thumb: { backgroundColor: V4.surface },
    thumbEmpty: { alignItems: 'center', justifyContent: 'center' },

    line: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    name: { ...T.caption, color: V4.red, marginBottom: 2 },
    lineText: { ...T.body, color: V4.ink },

    coach: { overflow: 'hidden', gap: 14 },
    coachHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
    coachText: { ...T.body, color: V4.ink },
    coachBtn: {
        height: 46, borderRadius: R4.full, backgroundColor: V4.surface,
        alignItems: 'center', justifyContent: 'center',
    },
    coachBtnText: { ...T.btn, color: V4.ink },

    head: { flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 14 },
    headText: { ...T.h, color: V4.ink, flex: 1 },

    kv: { flexDirection: 'row', gap: 14, paddingVertical: 4 },
    kvKey: { ...T.small, color: V4.ink3, width: 44, paddingTop: 1 },
    kvVal: { ...T.bodyB, color: V4.ink, flex: 1 },

    empty: { alignItems: 'center', gap: 8, paddingVertical: 40 },
    emptyText: { ...T.bodyB, color: V4.ink2 },
    emptySub: { ...T.small, color: V4.ink3 },
});
