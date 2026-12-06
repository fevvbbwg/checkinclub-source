import React, { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import Screen from '@components/v4/Screen';
import Press from '@components/v4/Press';
import ErrorState from '@components/v4/state/ErrorState';
import CheckInFilter, { FilterType } from './CheckInFilter';
import CheckInPostItem from './CheckInPostItem';
import { EmptyCard } from './recordKit';
import { R4, T, V4 } from '@/constants/v4';

interface CheckInFeedFormProps {
    items: any[];
    loading: boolean;
    error?: string | null;
    loadFeed: (filter: FilterType) => void;
    filter: FilterType;
    setFilter: (filter: FilterType) => void;
}

const PAGE = 15;
const rise = (i: number) => FadeInDown.delay(60 + i * 60).springify().damping(18).stiffness(170);

export default function CheckInFeedView({
    items,
    loading,
    error,
    loadFeed,
    filter,
    setFilter,
}: CheckInFeedFormProps) {
    const [limit, setLimit] = useState(PAGE);

    if (loading && items.length === 0) {
        return (
            <View style={styles.loading}>
                <ActivityIndicator color={V4.red} />
                <Text style={styles.loadingText}>체크인 피드를 불러오는 중...</Text>
            </View>
        );
    }

    return (
        <Screen
            showBack
            aura
            title="체크인 피드"
            subtitle="오늘까지 쌓인 인증 기록을 게시글처럼 모았어요."
            refreshing={loading}
            onRefresh={() => loadFeed(filter)}
        >
            <CheckInFilter filter={filter} onFilterChange={(f) => { setLimit(PAGE); setFilter(f); }} />

            {items.length === 0 && error ? (
                <ErrorState title="체크인 피드를 불러오지 못했어요" onRetry={() => loadFeed(filter)} retrying={loading} />
            ) : items.length === 0 ? (
                <Animated.View entering={rise(0)}>
                    <EmptyCard icon="images-outline" title="아직 올라온 인증 게시글이 없어요" sub="체크인을 시작하면 이곳에 게시글처럼 쌓여요" />
                </Animated.View>
            ) : (
                items.slice(0, limit).map((item, i) => (
                    <Animated.View key={item.checkInId} entering={i < 8 ? rise(i) : undefined}>
                        <CheckInPostItem item={item} />
                    </Animated.View>
                ))
            )}

            {items.length > limit && (
                <Press scale={0.97} onPress={() => setLimit((n) => n + PAGE)} style={styles.more}>
                    <Text style={styles.moreText}>이전 게시글 더 보기 · {items.length - limit}개</Text>
                </Press>
            )}
        </Screen>
    );
}

const styles = StyleSheet.create({
    loading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, backgroundColor: V4.page },
    loadingText: { ...T.small, color: V4.ink3 },
    more: {
        alignItems: 'center', justifyContent: 'center', minHeight: 46,
        borderRadius: R4.full, backgroundColor: V4.bg,
    },
    moreText: { ...T.small, color: V4.ink2 },
});
