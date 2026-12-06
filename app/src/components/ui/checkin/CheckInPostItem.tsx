import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import Card from '@components/v4/Card';
import Supervisor from '@components/supervisor/Supervisor';
import { useSupervisor } from '@/context/SupervisorContext';
import { resolveImageUrl } from '@utils/image';
import type { CheckInFeedItem } from '@/types/goal';
import { R4, T, V4 } from '@/constants/v4';
import { cleanFeedback, clock, dayOf, md, openFeedback, statusLabel } from './recordKit';

/** 인증 게시글 한 장 — 목표 · 한 일 · 메모 · 사진 · 감독관 코멘트. 누르면 AI 피드백 상세 */
export default function CheckInPostItem({ item }: { item: CheckInFeedItem }) {
    const { supervisor } = useSupervisor();
    const isMeasurement = item.actionKind === 'MEASUREMENT';
    const photo = resolveImageUrl(item.proofImageUrl);
    const advice = cleanFeedback(item.aiFeedback);
    const status = statusLabel(item.status);

    return (
        <Card onPress={() => openFeedback(item)} style={styles.card}>
            <View style={styles.head}>
                <View style={styles.flex}>
                    <Text style={styles.goal} numberOfLines={1}>{item.goalTitle ?? '목표 체크인'}</Text>
                    <Text style={styles.time}>{[md(dayOf(item)), clock(item.checkinTime)].filter(Boolean).join(' ')}</Text>
                </View>
                <View style={styles.kind}>
                    <Text style={styles.kindText}>{isMeasurement ? '측정형' : '수행형'}</Text>
                </View>
            </View>

            <View style={styles.box}>
                <Text style={styles.boxText} numberOfLines={2}>{item.actionTitle}</Text>
                <Text style={styles.boxSide}>{status}</Text>
            </View>

            {!!item.note && <Text style={styles.note}>{item.note}</Text>}

            {!!photo && <Image source={{ uri: photo }} style={styles.photo} resizeMode="cover" />}

            {item.valueReported != null && (
                <View style={styles.box}>
                    <Text style={styles.boxText}>측정값 {item.valueReported}</Text>
                    <Text style={styles.boxSide}>기록</Text>
                </View>
            )}

            {!!advice && (
                <View style={styles.ai}>
                    <Supervisor config={supervisor} size={40} still interactive={false} />
                    <View style={styles.flex}>
                        <Text style={styles.aiLabel}>{supervisor.name} 코멘트</Text>
                        <Text style={styles.aiText} numberOfLines={4}>{advice}</Text>
                    </View>
                </View>
            )}

            <View style={styles.foot}>
                <Text style={styles.footText}>+{item.distanceEarned}km</Text>
                <Text style={styles.footText}>{status}</Text>
            </View>
        </Card>
    );
}

const styles = StyleSheet.create({
    flex: { flex: 1 },
    card: { gap: 12 },
    head: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
    goal: { ...T.h, color: V4.ink },
    time: { ...T.caption, color: V4.ink3, marginTop: 2 },
    kind: { borderRadius: R4.full, paddingHorizontal: 10, paddingVertical: 4, backgroundColor: V4.surface },
    kindText: { ...T.caption, color: V4.ink2 },

    box: {
        flexDirection: 'row', alignItems: 'center', gap: 10,
        backgroundColor: V4.surface, borderRadius: R4.md, borderCurve: 'continuous',
        paddingHorizontal: 14, paddingVertical: 11,
    },
    boxText: { flex: 1, ...T.small, color: V4.ink },
    boxSide: { ...T.caption, color: V4.ink3 },

    note: { ...T.body, color: V4.ink },
    photo: { width: '100%', height: 220, borderRadius: R4.md, backgroundColor: V4.surface },

    ai: {
        flexDirection: 'row', alignItems: 'flex-start', gap: 10,
        backgroundColor: V4.redSoft, borderRadius: R4.md, borderCurve: 'continuous', padding: 12,
    },
    aiLabel: { ...T.caption, color: V4.red, marginBottom: 2 },
    aiText: { ...T.small, color: V4.ink },

    foot: { flexDirection: 'row', justifyContent: 'space-between' },
    footText: { ...T.caption, color: V4.ink3 },
});
