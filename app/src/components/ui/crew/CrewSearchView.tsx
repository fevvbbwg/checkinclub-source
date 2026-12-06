import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams } from 'expo-router';

import { resolveImageUrl } from '@utils/image';
import Card from '@components/v4/Card';
import Chip from '@components/v4/Chip';
import Press from '@components/v4/Press';
import { L4, R4, S4, T, V4 } from '@/constants/v4';
import { CrewInitial, CrewScreen, rise, Row, SectionHead, StatusPill, useThemeLabels } from './CrewKit';

/** 상태 칩 — 훅의 STATUS_FILTERS 순서(전체 · 모집중 · 레이스중 · 완료)에 맞춘 번호 */
const FILTERS: { label: string; status?: number; recommend?: boolean }[] = [
    { label: '전체', status: 0 },
    { label: '모집중', status: 1 },
    { label: '활동중', status: 2 },
    { label: '추천', recommend: true },
];

/** 크루 찾기. 검색 · 상태 · 카테고리로 좁히고, 초대코드가 있으면 바로 들어간다 */
export default function CrewSearchView(props: any) {
    const {
        allCrews, myJoinedCrews,
        searchKeyword, setSearchKeyword,
        allCategories, findCategory, setFindCategory,
        selectedStatusIndex, setSelectedStatusIndex,
        handleCrewPress,
        inviteCode, setInviteCode, handleJoinByInvite,
    } = props;
    const themeLabel = useThemeLabels();
    const { filter } = useLocalSearchParams<{ filter?: string }>();
    const [recommend, setRecommend] = useState(filter === 'recommend');
    // 크루 홈 배너에서 들어오면 그 배너가 말한 칸을 먼저 연다
    useEffect(() => {
        if (filter === 'recruiting') setSelectedStatusIndex?.(1);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [filter]);
    const [focus, setFocus] = useState<'search' | 'invite' | null>(null);

    const joinedIds = new Set(((myJoinedCrews ?? []) as any[]).map((c) => c.crewId));
    const base = (allCrews ?? []) as any[];
    // 추천: 아직 안 들어간 크루 중 모집 중인 크루가 먼저
    const list = recommend
        ? base
            .filter((c) => !joinedIds.has(c.crewId) && c.status !== 'COMPLETED')
            .sort((a, b) => Number(b.status === 'RECRUITING') - Number(a.status === 'RECRUITING'))
        : base;

    const activeFilter = recommend ? 3 : FILTERS.findIndex((f) => f.status === selectedStatusIndex);

    return (
        <CrewScreen title="크루 찾기">
            <Animated.View entering={rise(0)} style={[styles.search, focus === 'search' && styles.focus, S4.card]}>
                <Ionicons name="search" size={20} color={V4.ink3} />
                <TextInput
                    style={styles.input}
                    placeholder="관심사가 맞는 사람을 찾아봐요"
                    placeholderTextColor={V4.ink3}
                    value={searchKeyword}
                    onChangeText={setSearchKeyword}
                    onFocus={() => setFocus('search')}
                    onBlur={() => setFocus(null)}
                    returnKeyType="search"
                />
                {!!searchKeyword && (
                    <Press scale={0.85} onPress={() => setSearchKeyword('')} hitSlop={8} accessibilityLabel="검색어 지우기">
                        <Ionicons name="close-circle" size={18} color={V4.ink4} />
                    </Press>
                )}
            </Animated.View>

            <Animated.View entering={rise(1)}>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.hScroll} contentContainerStyle={styles.chipRow}>
                    {FILTERS.map((f, k) => (
                        <Chip
                            key={f.label}
                            label={f.label}
                            active={activeFilter === k}
                            onPress={() => {
                                if (f.recommend) { setRecommend(true); setSelectedStatusIndex(0); return; }
                                setRecommend(false);
                                setSelectedStatusIndex(f.status ?? 0);
                            }}
                        />
                    ))}
                </ScrollView>
                {allCategories?.length > 0 && (
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.hScroll} contentContainerStyle={[styles.chipRow, styles.catRow]}>
                        {allCategories.map((cat: string) => (
                            <Chip
                                key={cat}
                                label={`#${themeLabel(cat)}`}
                                active={findCategory === cat}
                                onPress={() => setFindCategory(findCategory === cat ? '' : cat)}
                            />
                        ))}
                    </ScrollView>
                )}
            </Animated.View>

            <Animated.View key={`${activeFilter}-${findCategory}`} entering={FadeIn.duration(200)}>
                {list.length === 0 ? (
                    <Card style={styles.empty}>
                        <Ionicons name="search-outline" size={28} color={V4.ink4} />
                        <Text style={styles.muted}>조건에 맞는 크루가 없어요.</Text>
                    </Card>
                ) : (
                    <Card padding={18} style={styles.listCard}>
                        {list.map((c, k) => (
                            <Animated.View key={c.crewId} entering={rise(k)}>
                                <Row
                                    first={k === 0}
                                    onPress={() => handleCrewPress(c.crewId)}
                                    left={<CrewInitial name={c.crewName} cover={resolveImageUrl(c.coverImageUrl) || null} />}
                                    title={c.crewName}
                                    sub={[`멤버 ${c.currentMembersCount ?? 0}`, themeLabel(c.trackTheme), joinedIds.has(c.crewId) ? '참여 중' : null]
                                        .filter(Boolean).join(' · ')}
                                    right={<StatusPill status={c.status} />}
                                />
                            </Animated.View>
                        ))}
                    </Card>
                )}
            </Animated.View>

            <Animated.View entering={rise(3)} style={styles.inviteWrap}>
                <SectionHead icon="key" iconColor={V4.ink2} title="초대코드가 있나요?" />
                <View style={[styles.invite, focus === 'invite' && styles.focus, S4.card]}>
                    <TextInput
                        style={styles.input}
                        placeholder="초대코드를 입력해 주세요"
                        placeholderTextColor={V4.ink3}
                        value={inviteCode}
                        onChangeText={setInviteCode}
                        autoCapitalize="characters"
                        onFocus={() => setFocus('invite')}
                        onBlur={() => setFocus(null)}
                    />
                    <Press onPress={handleJoinByInvite} scale={0.92} haptic="medium" style={styles.inviteBtn}>
                        <Text style={styles.inviteBtnText}>가입</Text>
                    </Press>
                </View>
            </Animated.View>
        </CrewScreen>
    );
}

const styles = StyleSheet.create({
    search: {
        flexDirection: 'row', alignItems: 'center', gap: 10,
        backgroundColor: V4.bg, borderRadius: 22, borderCurve: 'continuous',
        paddingHorizontal: 18, height: 60, borderWidth: 1.5, borderColor: 'transparent',
    },
    focus: { borderColor: V4.red },
    input: { flex: 1, ...T.body, fontSize: 15, color: V4.ink, padding: 0 },

    hScroll: { marginHorizontal: -L4.pad },
    chipRow: { paddingHorizontal: L4.pad, gap: 8 },
    catRow: { marginTop: 8 },

    listCard: { paddingVertical: 8 },
    empty: { alignItems: 'center', gap: 10, paddingVertical: 30 },
    muted: { ...T.body, color: V4.ink3 },

    inviteWrap: { gap: 10, marginTop: 6 },
    invite: {
        flexDirection: 'row', alignItems: 'center', gap: 10,
        backgroundColor: V4.bg, borderRadius: R4.full, paddingLeft: 18, paddingRight: 6, height: 56,
        borderWidth: 1.5, borderColor: 'transparent',
    },
    inviteBtn: { backgroundColor: V4.red, borderRadius: R4.full, paddingHorizontal: 20, paddingVertical: 11 },
    inviteBtnText: { ...T.btn, color: V4.onRed },
});
