import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Segment from '@components/v4/Segment';
import Supervisor from '@components/supervisor/Supervisor';
import { useSupervisor } from '@/context/SupervisorContext';
import { R4, T, V4 } from '@/constants/v4';

const TABS = [
    { label: '브리핑', path: '/coach/briefing' },
    { label: '분석', path: '/coach/analysis' },
    { label: '재설계', path: '/ai/AiRecommendationScreen' },
    { label: '대화', path: '/aiChat/AIChattingScreen' },
];

/** AI 코치의 네 갈래. 재설계와 대화는 뒤로 가면 이 화면으로 돌아오도록 쌓는다 */
export function CoachTabs({ active }: { active: number }) {
    return (
        <Segment
            tabs={TABS.map((t) => t.label)}
            active={active}
            onChange={(i) => {
                if (i === active) return;
                if (i < 2) router.replace(TABS[i].path as any);
                else router.push(TABS[i].path as any);
            }}
        />
    );
}

export function CoachHero({ eyebrow, title }: { eyebrow: string; title: string }) {
    const { supervisor } = useSupervisor();
    return (
        <View style={styles.hero}>
            <View style={styles.flex}>
                <Text style={styles.eyebrow}>{eyebrow}</Text>
                <Text style={styles.title}>{title}</Text>
            </View>
            <Supervisor config={supervisor} size={58} mood="idle" />
        </View>
    );
}

/** 근거 한 줄 — 어떤 숫자를 어디서 가져왔는지 문장 아래에 붙인다 */
export function Evidence({ text, source }: { text: string; source?: string }) {
    return (
        <View style={styles.evidence}>
            <Text style={styles.evidenceText}>{text}</Text>
            {!!source && <Text style={styles.evidenceSource}>{source}</Text>}
        </View>
    );
}

export function CardTitle({ icon, color = V4.red, title }: {
    icon: React.ComponentProps<typeof Ionicons>['name'];
    color?: string;
    title: string;
}) {
    return (
        <View style={styles.cardTitle}>
            <Ionicons name={icon} size={17} color={color} />
            <Text style={styles.cardTitleText}>{title}</Text>
        </View>
    );
}

const styles = StyleSheet.create({
    flex: { flex: 1 },
    hero: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingBottom: 4 },
    eyebrow: { ...T.small, color: V4.ink2 },
    title: { ...T.title, color: V4.ink, marginTop: 6 },
    evidence: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10,
        backgroundColor: V4.surface, borderRadius: R4.md, borderCurve: 'continuous',
        paddingHorizontal: 12, paddingVertical: 9, marginTop: 8,
    },
    evidenceText: { ...T.small, color: V4.ink2, flex: 1 },
    evidenceSource: { ...T.caption, color: V4.ink3 },
    cardTitle: { flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 12 },
    cardTitleText: { ...T.h, color: V4.ink },
});
