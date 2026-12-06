import React from 'react';
import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Supervisor from '@components/supervisor/Supervisor';
import type { Mood } from '@components/supervisor/config';
import { useSupervisor } from '@/context/SupervisorContext';
import { R4, T, V4 } from '@/constants/v4';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

/** 감독관 한마디 — 작은 캐릭터 옆에 이름표와 말을 붙인다. 카드 안 · 바탕 위 어디든 놓인다 */
export function CoachLine({ text, mood = 'idle', size = 52, style, children }: {
    text: string;
    mood?: Mood;
    size?: number;
    style?: StyleProp<ViewStyle>;
    children?: React.ReactNode;
}) {
    const { supervisor } = useSupervisor();
    return (
        <View style={style}>
            <View style={styles.coach}>
                <Supervisor config={supervisor} size={size} mood={mood} glow={0.4} />
                <View style={styles.flex}>
                    <Text style={styles.coachName}>{supervisor.name} · AI 감독관</Text>
                    <Text style={styles.coachText}>{text}</Text>
                </View>
            </View>
            {children}
        </View>
    );
}

/** 숫자 세 칸. 흰 타일 위 큰 숫자, 아래 작은 이름 — 아이콘은 있으면 숫자 위에 */
export function StatTiles({ items, tone = 'white', style }: {
    items: { value: string; label: string; icon?: IconName; color?: string }[];
    tone?: 'white' | 'soft';
    style?: StyleProp<ViewStyle>;
}) {
    return (
        <View style={[styles.tiles, style]}>
            {items.map((s) => (
                <View key={s.label} style={[styles.tile, tone === 'soft' && styles.tileSoft]}>
                    {!!s.icon && <Ionicons name={s.icon} size={18} color={s.color ?? V4.red} style={styles.tileIcon} />}
                    <Text style={styles.tileValue} numberOfLines={1} adjustsFontSizeToFit>{s.value}</Text>
                    <Text style={styles.tileLabel}>{s.label}</Text>
                </View>
            ))}
        </View>
    );
}

/** 상태 한 단어 앞에 점 하나 — 인증됨은 초록, 나머지는 회색 */
export function StatusDot({ label, tone = 'ok' }: { label: string; tone?: 'ok' | 'off' | 'red' }) {
    const color = tone === 'ok' ? V4.ok : tone === 'red' ? V4.red : V4.ink3;
    return (
        <View style={styles.status}>
            <View style={[styles.dot, { backgroundColor: color }]} />
            <Text style={[styles.statusText, { color }]}>{label}</Text>
        </View>
    );
}

/** 단계 표시 — 얇은 빨강 막대 아래 '1 / 4 단계' */
export function StepLabel({ text }: { text: string }) {
    return <Text style={styles.step}>{text}</Text>;
}

/** 작은 태그 — 회색 바탕 */
export function Tag({ label, icon, tone = 'soft' }: { label: string; icon?: IconName; tone?: 'soft' | 'white' | 'red' }) {
    return (
        <View style={[styles.tag, tone === 'white' && styles.tagWhite, tone === 'red' && styles.tagRed]}>
            {!!icon && <Ionicons name={icon} size={11} color={tone === 'red' ? V4.red : V4.ink2} />}
            <Text style={[styles.tagText, tone === 'red' && styles.tagTextRed]}>{label}</Text>
        </View>
    );
}

export const VERIFY_LABEL: Record<string, string> = {
    CHECK_ONLY: '완료 체크',
    TEXT_ONLY: '텍스트 기록',
    PHOTO_ONLY: '사진 인증',
    PHOTO_TEXT: '사진 + 텍스트',
    NUMERIC_ONLY: '수치 입력',
    NUMERIC_PHOTO: '수치 + 사진',
};

/** 밀스톤 이름에서 괄호 속 영어를 떼어 낸다 — '가속 구간 (Main Sprint)' → '가속 구간' */
export function milestoneLabel(name?: string | null) {
    if (!name) return '';
    return name.replace(/\s*\(.*?\)\s*$/, '').trim();
}

/** 밀스톤 이름 괄호 속 영어 — '스타트 라인 (Warm-up)' → 'Warm-up' */
export function milestoneSub(name?: string | null) {
    const m = name?.match(/\(([^)]+)\)\s*$/);
    return m ? m[1] : '';
}

export const seoulToday = () => new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);

/** '2026-11-05' → '11월 5일' */
export function koDate(iso?: string | null) {
    if (!iso) return '';
    const [, m, d] = iso.slice(0, 10).split('-').map(Number);
    return m && d ? `${m}월 ${d}일` : '';
}

/** 날짜 · 시각 — '11월 5일 오후 12:42' */
export function koDateTime(iso?: string | null) {
    if (!iso) return '';
    const day = koDate(iso);
    const t = iso.slice(11, 16);
    if (!t) return day;
    const [h, min] = t.split(':').map(Number);
    const ampm = h < 12 ? '오전' : '오후';
    const h12 = h % 12 === 0 ? 12 : h % 12;
    return `${day} ${ampm} ${h12}:${String(min).padStart(2, '0')}`;
}

const styles = StyleSheet.create({
    flex: { flex: 1 },
    coach: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    coachName: { ...T.caption, color: V4.red },
    coachText: { ...T.body, color: V4.ink, marginTop: 2 },

    tiles: { flexDirection: 'row', gap: 8 },
    tile: { flex: 1, backgroundColor: V4.bg, borderRadius: R4.md, borderCurve: 'continuous', paddingHorizontal: 14, paddingVertical: 12 },
    tileSoft: { backgroundColor: V4.surface },
    tileIcon: { marginBottom: 6 },
    tileValue: { ...T.num, fontSize: 21, lineHeight: 26, color: V4.ink, fontVariant: ['tabular-nums'] },
    tileLabel: { ...T.small, color: V4.ink2, marginTop: 1 },

    status: { flexDirection: 'row', alignItems: 'center', gap: 5 },
    dot: { width: 7, height: 7, borderRadius: 4 },
    statusText: { ...T.caption, fontSize: 12 },

    step: { ...T.caption, fontSize: 12, color: V4.ink2 },

    tag: {
        flexDirection: 'row', alignItems: 'center', gap: 3,
        backgroundColor: V4.surface, borderRadius: R4.full, paddingHorizontal: 9, paddingVertical: 3,
    },
    tagWhite: { backgroundColor: V4.bg },
    tagRed: { backgroundColor: V4.redSoft },
    tagText: { ...T.caption, fontSize: 11, color: V4.ink2 },
    tagTextRed: { color: V4.red },
});
