import React from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import Chip from '@components/v4/Chip';

export type FilterType = 'ALL' | 'EXECUTION' | 'MEASUREMENT';

interface CheckInFilterProps {
    filter: FilterType;
    onFilterChange: (filter: FilterType) => void;
}

const FILTERS: { key: FilterType; label: string }[] = [
    { key: 'ALL', label: '전체' },
    { key: 'EXECUTION', label: '수행형' },
    { key: 'MEASUREMENT', label: '측정형' },
];

/** 가로로 흐르는 알약 필터. 고른 칸만 검게 채운다 — 크루 · 알림 필터와 같은 규칙 */
export default function CheckInFilter({ filter, onFilterChange }: CheckInFilterProps) {
    return (
        <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.scroll}
            contentContainerStyle={styles.row}
        >
            {FILTERS.map((item) => {
                const on = filter === item.key;
                return (
                    <Chip key={item.key} label={item.label} active={on} onPress={() => onFilterChange(item.key)} />
                );
            })}
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    scroll: { marginHorizontal: -20, flexGrow: 0 },
    row: { paddingHorizontal: 20, gap: 8 },
});
