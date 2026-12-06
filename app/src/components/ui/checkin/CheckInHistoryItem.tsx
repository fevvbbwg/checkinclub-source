import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Press from '@components/v4/Press';
import type { CheckInFeedItem } from '@/types/goal';
import { T, V4 } from '@/constants/v4';
import { dayOf, md, openFeedback, StatusTag, Thumb } from './recordKit';

/** 기록 목록 한 줄 — 사진 · 제목 · 날짜와 메모 · 상태. 누르면 AI 피드백 상세 */
export default function CheckInHistoryItem({ item, divider }: { item: CheckInFeedItem; divider?: boolean }) {
    const sub = [md(dayOf(item)), item.note?.split('\n')[0]?.trim() || (item.valueReported != null ? `측정값 ${item.valueReported}` : '')]
        .filter(Boolean)
        .join(' · ');

    return (
        <Press
            scale={0.98}
            onPress={() => openFeedback(item)}
            style={[styles.row, divider && styles.divider]}
            accessibilityLabel={`${item.actionTitle}, ${sub}`}
        >
            <Thumb item={item} />
            <View style={styles.flex}>
                <Text style={styles.title} numberOfLines={1}>{item.actionTitle}</Text>
                <Text style={styles.sub} numberOfLines={1}>{sub}</Text>
            </View>
            <StatusTag item={item} />
        </Press>
    );
}

const styles = StyleSheet.create({
    flex: { flex: 1 },
    row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 13 },
    divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: V4.line },
    title: { ...T.bodyB, fontSize: 15, color: V4.ink },
    sub: { ...T.small, color: V4.ink3, marginTop: 2 },
});
