import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { ZoomIn, ZoomOut } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import Press from '@components/v4/Press';
import Button from '@components/v4/Button';
import Supervisor from '@components/supervisor/Supervisor';
import { useSupervisor } from '@/context/SupervisorContext';
import { AppNotification } from '@/types/notification';
import { dateLabel, NOTI_META, timeAgo } from './notiMeta';
import { R4, T, V4 } from '@/constants/v4';

interface Props {
    item: AppNotification;
    onPress: (item: AppNotification) => void;
    /** '나중에' — 읽음으로만 두고 넘어간다. 주면 감독관 · 리포트 알림에 행동 버튼이 붙는다 */
    onLater?: (item: AppNotification) => void;
    divider?: boolean;
    /** 아카이브처럼 제목과 날짜만 */
    compact?: boolean;
}

/** 알림 한 줄. 왼쪽 색 타일 · 제목 · 한 줄 설명과 시간. 안 읽은 줄만 빨간 점이 붙는다 */
export default function NotificationRow({ item, onPress, onLater, divider, compact }: Props) {
    const meta = NOTI_META[item.type] ?? NOTI_META.SYSTEM;
    const { supervisor } = useSupervisor();
    const ai = item.type === 'AI_INTERVENTION';
    const actionable = !!onLater && !compact && !item.read && !!item.link && (ai || item.type === 'AI_REPORT');
    const sub = compact ? dateLabel(item.createdAt) : [item.body, timeAgo(item.createdAt)].filter(Boolean).join(' · ');

    return (
        <View style={[styles.wrap, divider && styles.divider]}>
            <Press scale={0.98} onPress={() => onPress(item)} style={styles.row} accessibilityLabel={`${meta.label}, ${item.title}`}>
                {ai ? (
                    // 감독관이 직접 건넨 말 — 아이콘 대신 내 감독관이 나온다
                    <View style={styles.face}>
                        <Supervisor config={supervisor} size={44} still interactive={false} />
                    </View>
                ) : (
                    <View style={[styles.tile, { backgroundColor: meta.tint }]}>
                        <Ionicons name={meta.icon} size={19} color={meta.color} />
                    </View>
                )}

                <View style={styles.flex}>
                    <Text style={[styles.title, !item.read && styles.titleUnread]} numberOfLines={1}>{item.title}</Text>
                    {!!sub && <Text style={styles.sub} numberOfLines={compact ? 1 : 2}>{sub}</Text>}
                </View>

                {/* 읽으면 점이 쏙 줄어들며 사라진다 */}
                {!item.read && (
                    <Animated.View entering={ZoomIn.springify().damping(12)} exiting={ZoomOut.duration(160)} style={styles.dot} />
                )}
            </Press>

            {actionable && (
                ai ? (
                    <View style={styles.actions}>
                        <Button label="나중에" variant="secondary" onPress={() => onLater?.(item)} style={styles.action} />
                        <Button label="제안 보기" onPress={() => onPress(item)} style={styles.action} />
                    </View>
                ) : (
                    <View style={styles.actions}>
                        <Button label="리포트 읽기" variant="secondary" onPress={() => onPress(item)} style={styles.action} />
                    </View>
                )
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    flex: { flex: 1 },
    wrap: { paddingHorizontal: 16 },
    divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: V4.line },
    row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 },
    face: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
    tile: {
        width: 40, height: 40, borderRadius: 12, borderCurve: 'continuous',
        alignItems: 'center', justifyContent: 'center',
    },
    title: { ...T.bodyB, fontSize: 15, color: V4.ink2 },
    titleUnread: { color: V4.ink },
    sub: { ...T.small, color: V4.ink3, marginTop: 2 },
    dot: { width: 8, height: 8, borderRadius: R4.full, backgroundColor: V4.red },
    actions: { flexDirection: 'row', gap: 8, paddingBottom: 14 },
    action: { flex: 1, height: 44 },
});
