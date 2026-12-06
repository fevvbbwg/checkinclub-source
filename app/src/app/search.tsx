import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeIn } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import searchService, { SearchItem, SearchResult } from '@services/searchService';
import Card from '@components/v4/Card';
import Chip from '@components/v4/Chip';
import Press from '@components/v4/Press';
import { R4, T, V4 } from '@/constants/v4';

type IconName = React.ComponentProps<typeof Ionicons>['name'];
type SectionKey = 'goals' | 'tasks' | 'checkins' | 'reports' | 'crews';

const SECTIONS: { key: SectionKey; label: string; icon: IconName; color: string }[] = [
    { key: 'goals', label: '목표', icon: 'flag', color: '#F5264A' },
    { key: 'tasks', label: '할 일', icon: 'checkbox', color: '#16A085' },
    { key: 'checkins', label: '체크인', icon: 'checkmark-done', color: '#4D8DFF' },
    { key: 'reports', label: '리포트', icon: 'document-text', color: '#E8A317' },
    { key: 'crews', label: '크루', icon: 'people', color: '#8B6CFF' },
];

// 입력이 멈추고 이만큼 지나면 찾는다
const DEBOUNCE_MS = 300;

function open(key: SectionKey, it: SearchItem) {
    switch (key) {
        case 'goals':
            return router.push({ pathname: '/goal/[goalId]/GoalRaceScreen', params: { goalId: String(it.id) } } as any);
        case 'tasks':
            return router.push({ pathname: '/action/ActionDetailScreen', params: { actionId: String(it.id) } } as any);
        case 'checkins':
            if (it.goalId == null) return;
            return router.push({ pathname: '/goal/[goalId]/checkinDetailScreen', params: { goalId: String(it.goalId) } } as any);
        case 'reports':
            return router.push({ pathname: '/report/[reportId]', params: { reportId: String(it.id) } } as any);
        case 'crews':
            return router.push({ pathname: '/crew/DetailCrewScreen', params: { id: String(it.id) } } as any);
    }
}

export default function SearchScreen() {
    const insets = useSafeAreaInsets();
    const [q, setQ] = useState('');
    const [filter, setFilter] = useState<SectionKey | 'all'>('all');
    const [result, setResult] = useState<SearchResult | null>(null);
    const [loading, setLoading] = useState(false);
    const [failed, setFailed] = useState(false);
    const seq = useRef(0);

    const query = q.trim();

    useEffect(() => {
        if (!query) { setResult(null); setLoading(false); return; }
        setLoading(true);
        const mine = ++seq.current;
        const t = setTimeout(() => {
            searchService.search(query)
                // 늦게 온 이전 검색 결과가 새 결과를 덮지 않게 한다
                .then((r) => { if (mine === seq.current) { setResult(r); setFailed(false); } })
                .catch(() => { if (mine === seq.current) setFailed(true); })
                .finally(() => { if (mine === seq.current) setLoading(false); });
        }, DEBOUNCE_MS);
        return () => clearTimeout(t);
    }, [query]);

    const counts = useMemo(() => {
        const c: Record<SectionKey, number> = { goals: 0, tasks: 0, checkins: 0, reports: 0, crews: 0 };
        if (result) SECTIONS.forEach((s) => { c[s.key] = result[s.key].length; });
        return c;
    }, [result]);
    const total = Object.values(counts).reduce((a, b) => a + b, 0);
    const shown = SECTIONS.filter((s) => (filter === 'all' || filter === s.key) && counts[s.key] > 0);

    return (
        <View style={[styles.root, { paddingTop: insets.top + 8 }]}>
            <View style={styles.bar}>
                <View style={styles.field}>
                    <Ionicons name="search" size={18} color={V4.ink3} />
                    <TextInput
                        style={styles.input}
                        value={q}
                        onChangeText={setQ}
                        placeholder="목표, 할 일, 체크인, 리포트, 크루"
                        placeholderTextColor={V4.ink4}
                        autoFocus
                        returnKeyType="search"
                        maxLength={50}
                        accessibilityLabel="검색어"
                    />
                    {!!q && (
                        <Press scale={0.9} onPress={() => setQ('')} style={styles.clear} accessibilityLabel="검색어 지우기">
                            <Ionicons name="close-circle" size={18} color={V4.ink4} />
                        </Press>
                    )}
                </View>
                <Press scale={0.95} onPress={() => (router.canGoBack() ? router.back() : router.replace('/main/MainScreen' as any))}
                       style={styles.cancel} accessibilityLabel="취소">
                    <Text style={styles.cancelText}>취소</Text>
                </Press>
            </View>

            {!!query && (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} style={styles.chipRow}>
                    <Chip label="전체" count={total} active={filter === 'all'} onPress={() => setFilter('all')} />
                    {SECTIONS.map((s) => (
                        <Chip key={s.key} label={s.label} count={counts[s.key]} active={filter === s.key} onPress={() => setFilter(s.key)} />
                    ))}
                </ScrollView>
            )}

            <ScrollView contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 32 }]} keyboardShouldPersistTaps="handled"
                        keyboardDismissMode="on-drag">
                {!query && <Text style={styles.empty}>내 목표, 할 일, 체크인 메모, 리포트와 크루를 한 번에 찾아요.</Text>}
                {!!query && loading && !result && <ActivityIndicator color={V4.red} style={styles.spinner} />}
                {!!query && failed && <Text style={styles.empty}>찾지 못했어요. 연결을 확인하고 다시 시도해 주세요.</Text>}
                {!!query && !loading && !failed && result && total === 0 && (
                    <Text style={styles.empty}>'{query}'와 맞는 기록이 없어요.</Text>
                )}

                {shown.map((s) => (
                    <Animated.View key={s.key} entering={FadeIn.duration(160)}>
                        <Text style={styles.section}>{s.label}</Text>
                        <Card padding={0}>
                            {result![s.key].map((it, i) => (
                                <Press
                                    key={`${s.key}-${it.id}`}
                                    scale={0.99}
                                    onPress={() => open(s.key, it)}
                                    style={[styles.row, i > 0 && styles.divider]}
                                    accessibilityLabel={`${s.label} ${it.title}`}
                                >
                                    <View style={[styles.icon, { backgroundColor: `${s.color}1F` }]}>
                                        <Ionicons name={s.icon} size={17} color={s.color} />
                                    </View>
                                    <View style={styles.flex}>
                                        <Text style={styles.title} numberOfLines={1}>{it.title}</Text>
                                        {!!it.sub && <Text style={styles.sub} numberOfLines={1}>{it.sub}</Text>}
                                    </View>
                                    <Ionicons name="chevron-forward" size={15} color={V4.ink4} />
                                </Press>
                            ))}
                        </Card>
                    </Animated.View>
                ))}

                {!!query && (
                    <Press
                        scale={0.98}
                        onPress={() => router.push({ pathname: '/aiChat/AIChattingScreen', params: { draft: `${query}에 대해 알려줘` } } as any)}
                        style={styles.ask}
                        accessibilityLabel={`체키에게 ${query} 묻기`}
                    >
                        <Ionicons name="chatbubble-ellipses" size={18} color="#8B6CFF" />
                        <View style={styles.flex}>
                            <Text style={styles.title}>체키에게 묻기</Text>
                            <Text style={styles.sub} numberOfLines={1}>"{query}에 대해 알려줘"</Text>
                        </View>
                        <Ionicons name="chevron-forward" size={15} color={V4.ink4} />
                    </Press>
                )}
            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({
    root: { flex: 1, backgroundColor: V4.page },
    flex: { flex: 1 },
    bar: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16 },
    field: {
        flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, height: 44, paddingHorizontal: 12,
        borderRadius: R4.full, backgroundColor: V4.bg, borderWidth: StyleSheet.hairlineWidth, borderColor: V4.line,
    },
    input: { ...T.body, flex: 1, color: V4.ink, paddingVertical: 0 },
    clear: { width: 32, height: 44, alignItems: 'center', justifyContent: 'center' },
    cancel: { minHeight: 44, justifyContent: 'center' },
    cancelText: { ...T.bodyB, color: V4.ink2 },
    chipRow: { flexGrow: 0, marginTop: 12 },
    chips: { gap: 8, paddingHorizontal: 16 },
    list: { paddingHorizontal: 16, paddingTop: 8, gap: 6 },
    spinner: { marginTop: 40 },
    empty: { ...T.body, color: V4.ink3, textAlign: 'center', marginTop: 40, marginHorizontal: 20 },
    section: { ...T.small, color: V4.ink3, marginTop: 12, marginBottom: 6, marginLeft: 4 },
    row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12, minHeight: 56 },
    divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: V4.line },
    icon: { width: 34, height: 34, borderRadius: 10, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center' },
    title: { ...T.bodyB, color: V4.ink },
    sub: { ...T.small, color: V4.ink3, marginTop: 1 },
    ask: {
        flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 18, padding: 14,
        borderRadius: R4.card, borderCurve: 'continuous', backgroundColor: V4.surface,
    },
});
