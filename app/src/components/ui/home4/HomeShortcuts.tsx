import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Card from '@components/v4/Card';
import Press from '@components/v4/Press';
import LiveIcon, { LiveKind } from '@components/signature/LiveIcon';
import { T, V4 } from '@/constants/v4';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

const ITEMS: { icon: IconName; label: string; color: string; tint: string; href: string; kind: LiveKind }[] = [
    { icon: 'flag', label: '목표 관리', color: '#F5264A', tint: 'rgba(245,38,74,0.12)', href: '/goal/manage', kind: 'wave' },
    { icon: 'checkmark-done', label: '체크인 관리', color: '#16A085', tint: 'rgba(22,160,133,0.14)', href: '/checkin/manage', kind: 'pop' },
    { icon: 'document-text', label: '리포트', color: '#F5264A', tint: 'rgba(245,38,74,0.12)', href: '/report/shelf', kind: 'flip' },
    { icon: 'construct', label: '재설계', color: '#8B6CFF', tint: 'rgba(139,108,255,0.14)', href: '/ai/AiRecommendationScreen', kind: 'rock' },
    { icon: 'chatbubble-ellipses', label: 'AI 대화', color: '#B05CE0', tint: 'rgba(176,92,224,0.14)', href: '/aiChat/AIChattingScreen', kind: 'pop' },
    { icon: 'bar-chart', label: '기록', color: '#4D8DFF', tint: 'rgba(77,141,255,0.14)', href: '/checkin/records', kind: 'grow' },
    { icon: 'calendar', label: '캘린더', color: '#3B9BE8', tint: 'rgba(59,155,232,0.14)', href: '/checkin/CheckInCalendarScreen', kind: 'lid' },
    { icon: 'images', label: '피드', color: '#16A085', tint: 'rgba(22,160,133,0.14)', href: '/checkin/CheckInFeedScreen', kind: 'drift' },
    { icon: 'people', label: '크루', color: '#4DA8FF', tint: 'rgba(77,168,255,0.14)', href: '/crew/FindCrewScreen', kind: 'bob' },
    { icon: 'color-palette', label: '꾸미기', color: '#E05AA8', tint: 'rgba(224,90,168,0.14)', href: '/supervisor', kind: 'spin' },
];

/** 바로가기. 처음 보일 때 차례로 한 번씩 움직이고, 누르면 그 아이콘만 다시 움직인다 */
export default function HomeShortcuts() {
    const [plays, setPlays] = useState<Record<string, number>>({});
    const replay = (label: string) => setPlays((p) => ({ ...p, [label]: (p[label] ?? 0) + 1 }));

    return (
        <Card padding={12} style={styles.card}>
            {ITEMS.map((it, i) => (
                <Press
                    key={it.label}
                    scale={0.9}
                    onPressIn={() => replay(it.label)}
                    onPress={() => router.push(it.href as any)}
                    style={styles.item}
                    accessibilityLabel={it.label}
                >
                    <View style={[styles.tile, { backgroundColor: it.tint }]}>
                        <LiveIcon name={it.icon} size={21} color={it.color} kind={it.kind} play={plays[it.label] ?? 0} delay={180 + i * 55} />
                    </View>
                    <Text style={styles.label} numberOfLines={1}>{it.label}</Text>
                </Press>
            ))}
        </Card>
    );
}

const styles = StyleSheet.create({
    card: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 },
    item: { width: '20%', alignItems: 'center', gap: 5 },
    tile: { width: 44, height: 44, borderRadius: 15, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center' },
    label: { ...T.caption, fontSize: 10.5, color: V4.ink, letterSpacing: -0.3 },
});
