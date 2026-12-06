import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Image, NativeScrollEvent, NativeSyntheticEvent, type ScrollViewInstance, StyleSheet, Text, View } from 'react-native';
import Animated, {
    FadeIn,
    SharedValue,
    useAnimatedScrollHandler,
    useAnimatedStyle,
    useReducedMotion,
    useSharedValue,
} from 'react-native-reanimated';
import { Canvas, LinearGradient, Rect, vec } from '@shopify/react-native-skia';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import crewService from '@services/CrewService';
import { resolveImageUrl } from '@utils/image';
import Card from '@components/v4/Card';
import Button from '@components/v4/Button';
import Segment from '@components/v4/Segment';
import Supervisor from '@components/supervisor/Supervisor';
import { RACERS } from '@components/supervisor/config';
import { useSupervisor } from '@/context/SupervisorContext';
import Press from '@components/v4/Press';
import { R4, S4, T, V4 } from '@/constants/v4';
import {
    CrewInitial,
    CrewScreen,
    dayKeyOf,
    fullImageUrl,
    kstToday,
    monthDay,
    rise,
    Row,
    SectionHead,
    StatusPill,
    timeAgo,
    useThemeLabels,
} from './CrewKit';

type View3 = 'browse' | 'mine' | 'waiting';
const VIEWS: { key: View3; label: string }[] = [
    { key: 'browse', label: '둘러보기' },
    { key: 'mine', label: '내 크루' },
    { key: 'waiting', label: '대기중' },
];

const WAITING = ['RECRUITING', 'WAITING_TO_START'];

/** 머리 오른쪽에 모여 선 레이서 셋 — 나의 감독관이 맨 앞 */
function Crowd() {
    const { supervisor } = useSupervisor();
    return (
        <View style={styles.crowd} pointerEvents="none">
            <Supervisor config={RACERS[1]} size={58} interactive={false} />
            <Supervisor config={RACERS[2]} size={58} interactive={false} style={styles.crowdMid} />
            <Supervisor config={supervisor} size={62} mood="happy" interactive={false} style={styles.crowdMid} />
        </View>
    );
}

type IconName = React.ComponentProps<typeof Ionicons>['name'];

const SLIDES: { icon: IconName; title: string; sub: string; cta: string; go: 'popular' | 'recruit' | 'create' }[] = [
    { icon: 'flame', title: '이번 주 인기 크루', sub: '활발하게 달리는 팀을 만나 보세요', cta: '보러 가기', go: 'popular' },
    { icon: 'people', title: '새 동료 모집 중', sub: '관심사가 맞는 사람을 찾아봐요', cta: '찾아보기', go: 'recruit' },
    { icon: 'flag', title: '나만의 크루 만들기', sub: '직접 크루를 만들고 리더가 되어 보세요', cta: '만들기', go: 'create' },
];

const SLIDE_MS = 4000;

/** 배너 아래 점. 지금 칸만 길쭉하고, 손으로 넘기는 만큼 따라 늘었다 줄어든다 */
function BannerDot({ i, x, w }: { i: number; x: SharedValue<number>; w: number }) {
    const style = useAnimatedStyle(() => {
        const d = w > 0 ? Math.abs(x.value / w - i) : i === 0 ? 0 : 1;
        const on = Math.max(0, 1 - Math.min(d, 1));
        return { width: 6 + 12 * on, opacity: 0.45 + 0.55 * on };
    });
    return <Animated.View style={[styles.dot, style]} />;
}

/** 크루 홈 맨 위 추천 배너 — 4초마다 넘어가고 손으로도 넘긴다. 동작 줄이기면 저절로 넘어가지 않는다 */
function CrewBanner({ onCreate }: { onCreate: () => void }) {
    const reduced = useReducedMotion();
    const ref = useRef<ScrollViewInstance>(null);
    const [w, setW] = useState(0);
    const [idx, setIdx] = useState(0);
    const [held, setHeld] = useState(false);
    const x = useSharedValue(0);

    const onScroll = useAnimatedScrollHandler((e) => {
        x.value = e.contentOffset.x;
    });

    useEffect(() => {
        if (reduced || held || w <= 0) return;
        const t = setTimeout(() => {
            const next = (idx + 1) % SLIDES.length;
            ref.current?.scrollTo({ x: next * w, animated: true });
            setIdx(next);
        }, SLIDE_MS);
        return () => clearTimeout(t);
    }, [idx, held, reduced, w]);

    const settle = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
        if (w > 0) setIdx(Math.round(e.nativeEvent.contentOffset.x / w));
        setHeld(false);
    };

    const go = (k: (typeof SLIDES)[number]['go']) => {
        if (k === 'create') onCreate();
        else router.push(`/crew/SearchCrewScreen${k === 'recruit' ? '?filter=recruiting' : ''}` as any);
    };

    return (
        <View
            style={[styles.banner, S4.red]}
            onLayout={(e) => setW(e.nativeEvent.layout.width)}
        >
            {w > 0 && (
                <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
                    <Rect x={0} y={0} width={w} height={200}>
                        <LinearGradient start={vec(0, 0)} end={vec(w, 160)} colors={[V4.red, V4.coral]} />
                    </Rect>
                </Canvas>
            )}
            <Animated.ScrollView
                ref={ref as any}
                horizontal
                pagingEnabled
                showsHorizontalScrollIndicator={false}
                onScroll={onScroll}
                scrollEventThrottle={16}
                onScrollBeginDrag={() => setHeld(true)}
                onMomentumScrollEnd={settle}
            >
                {SLIDES.map((sl) => (
                    <Press
                        key={sl.title}
                        scale={0.98}
                        onPress={() => go(sl.go)}
                        style={[styles.slide, { width: w || undefined }]}
                        accessibilityRole="button"
                        accessibilityLabel={`${sl.title}, ${sl.sub}`}
                    >
                        <View style={styles.slideIcon}>
                            <Ionicons name={sl.icon} size={24} color={V4.red} />
                        </View>
                        <View style={styles.flex}>
                            <Text style={styles.slideTitle} numberOfLines={1}>{sl.title}</Text>
                            <Text style={styles.slideSub} numberOfLines={2}>{sl.sub}</Text>
                        </View>
                        <View style={styles.slideCta}>
                            <Text style={styles.slideCtaText}>{sl.cta}</Text>
                        </View>
                    </Press>
                ))}
            </Animated.ScrollView>
            <View style={styles.dots} pointerEvents="none">
                {SLIDES.map((_, i) => <BannerDot key={i} i={i} x={x} w={w} />)}
            </View>
        </View>
    );
}

export default function CrewFindView(props: any) {
    const { allCrews, myCrews, myJoinedCrews, profileNickname, handleCrewPress, handleCreateCrew } = props;
    const themeLabel = useThemeLabels();

    const [view, setView] = useState<View3>('browse');
    const [acts, setActs] = useState<any[]>([]);
    const [myRank, setMyRank] = useState<number | null>(null);

    const joined = useMemo(() => {
        const list = [...((myJoinedCrews ?? []) as any[])];
        // 지금 달리는 크루가 앞에 온다
        return list.sort((a, b) => Number(b.status === 'IN_PROGRESS') - Number(a.status === 'IN_PROGRESS'));
    }, [myJoinedCrews]);
    const joinedIds = useMemo(() => new Set(joined.map((c) => c.crewId)), [joined]);
    const primary = joined[0] ?? null;
    const idsKey = joined.slice(0, 3).map((c) => c.crewId).join(',');

    useEffect(() => {
        let alive = true;
        (async () => {
            const crews = joined.slice(0, 3);
            if (crews.length === 0) { setActs([]); setMyRank(null); return; }
            try {
                const [feeds, board] = await Promise.all([
                    Promise.all(crews.map((c) =>
                        crewService.getCrewFeed(c.crewId)
                            .then((l) => l.map((f: any) => ({ ...f, crewId: c.crewId, crewName: c.crewName })))
                            .catch(() => []))),
                    crewService.getCrewLeaderboard(crews[0].crewId).catch(() => []),
                ]);
                const merged = (feeds.flat() as any[]).filter(Boolean);
                merged.sort((a, b) =>
                    String(b?.checkinTime ?? b?.checkinDate ?? '').localeCompare(String(a?.checkinTime ?? a?.checkinDate ?? '')));
                if (!alive) return;
                setActs(merged);
                const mine = profileNickname ? board.find((e: any) => e.nickname === profileNickname) : null;
                setMyRank(mine?.rank ?? null);
            } catch {
                if (alive) setActs([]);
            }
        })();
        return () => { alive = false; };
    }, [idsKey, profileNickname]);

    // 대표 크루에서 오늘 체크인한 사람 수
    const todayCount = useMemo(() => {
        if (!primary) return 0;
        const today = kstToday();
        const who = new Set<string>();
        acts.forEach((f) => {
            if (f.crewId === primary.crewId && dayKeyOf(f.checkinTime ?? f.checkinDate) === today) {
                who.add(String(f.userId ?? f.nickname));
            }
        });
        return who.size;
    }, [acts, primary]);

    const all = (allCrews ?? []) as any[];
    const popular = [...all]
        .filter((c) => c.status !== 'COMPLETED')
        .sort((a, b) => (b.currentMembersCount ?? 0) - (a.currentMembersCount ?? 0))
        .slice(0, 3);
    const popularIds = new Set(popular.map((c) => c.crewId));
    const myThemes = new Set(joined.map((c) => c.trackTheme).filter(Boolean));
    const fits = all
        .filter((c) => !joinedIds.has(c.crewId) && !popularIds.has(c.crewId) && c.status === 'RECRUITING')
        .sort((a, b) => Number(myThemes.has(b.trackTheme)) - Number(myThemes.has(a.trackTheme)))
        .slice(0, 2);
    const recruiting = all.find((c) => !joinedIds.has(c.crewId) && c.status === 'RECRUITING'
        && (c.maxMembers ?? 0) > (c.currentMembersCount ?? 0));

    const crewSub = (c: any, extra?: string | null) =>
        [`멤버 ${c.currentMembersCount ?? 0}`, themeLabel(c.trackTheme), extra].filter(Boolean).join(' · ');

    const fitReason = (c: any) =>
        myThemes.has(c.trackTheme)
            ? '관심 분야가 같아요'
            : c.recruitEndDate ? `${monthDay(c.recruitEndDate)}까지 모집해요` : '지금 모집 중이에요';

    const crewRow = (c: any, i: number, sub: string) => (
        <Row
            key={c.crewId}
            first={i === 0}
            onPress={() => handleCrewPress(c.crewId)}
            left={<CrewInitial name={c.crewName} cover={resolveImageUrl(c.coverImageUrl) || null} />}
            title={c.crewName}
            sub={sub}
            right={<StatusPill status={c.status} />}
        />
    );

    const mineList = ((myCrews ?? []) as any[]);
    const waitingList = mineList.filter((c) => WAITING.includes(c.status));
    const list = view === 'mine' ? mineList : waitingList;

    let i = 0;
    return (
        <CrewScreen showBack={false}>
            <Animated.View entering={rise(i++)} style={styles.hero}>
                <Text style={styles.eyebrow}>Together</Text>
                <Text style={styles.display}>함께 달리면{'\n'}더 멀리</Text>
                <Crowd />
            </Animated.View>

            <Animated.View entering={rise(i++)}>
                <CrewBanner onCreate={handleCreateCrew} />
            </Animated.View>

            <Animated.View entering={rise(i++)}>
                <Segment tabs={VIEWS.map((v) => v.label)} active={VIEWS.findIndex((v) => v.key === view)} onChange={(k) => setView(VIEWS[k].key)} />
            </Animated.View>

            {view === 'browse' ? (
                <Animated.View key="browse" entering={FadeIn.duration(220)} style={styles.pane}>
                    <Animated.View entering={rise(i++)}>
                        <Card padding={18}>
                            <SectionHead inCard title="내 크루" right={primary ? `오늘 ${todayCount}명 체크인` : undefined} />
                            {primary ? (
                                <>
                                    {joined.slice(0, 2).map((c, k) => crewRow(
                                        c,
                                        k,
                                        k === 0
                                            ? [myRank ? `내 순위 ${myRank}위` : null, `멤버 ${c.currentMembersCount ?? 0}`].filter(Boolean).join(' · ')
                                            : crewSub(c),
                                    ))}
                                    <Button
                                        label="크루 대시보드 열기"
                                        variant="secondary"
                                        onPress={() => router.push({ pathname: '/crew/DetailCrewScreen', params: { id: String(primary.crewId) } })}
                                        style={styles.innerBtn}
                                    />
                                </>
                            ) : (
                                <Text style={styles.muted}>아직 참여 중인 크루가 없어요. 마음에 드는 크루를 찾아보세요.</Text>
                            )}
                        </Card>
                    </Animated.View>

                    <Animated.View entering={rise(i++)}>
                        <Button label="나만의 크루 만들기" variant="secondary" onPress={handleCreateCrew} style={styles.createBtn} />
                    </Animated.View>

                    {popular.length > 0 && (
                        <Animated.View entering={rise(i++)} style={styles.section}>
                            <SectionHead
                                icon="flame"
                                iconColor={V4.coral}
                                title="이번 주 인기 크루"
                                right="전체"
                                onRightPress={() => router.push('/crew/SearchCrewScreen' as any)}
                            />
                            <Card padding={18} style={styles.listCard}>
                                {popular.map((c, k) => crewRow(c, k, crewSub(c)))}
                            </Card>
                        </Animated.View>
                    )}

                    {fits.length > 0 && (
                        <Animated.View entering={rise(i++)} style={styles.section}>
                            <SectionHead icon="sparkles" iconColor={V4.lavender} title="나에게 맞는 크루" />
                            <Card padding={18} style={styles.listCard}>
                                {fits.map((c, k) => crewRow(c, k, `멤버 ${c.currentMembersCount ?? 0} · ${fitReason(c)}`))}
                            </Card>
                        </Animated.View>
                    )}

                    {(acts.length > 0 || recruiting) && (
                        <Animated.View entering={rise(i++)} style={styles.section}>
                            <SectionHead icon="people" iconColor="#8B6CFF" title="크루 소식" />
                            <Card padding={18} style={styles.listCard}>
                                {acts.slice(0, 2).map((f, k) => {
                                    const photo = fullImageUrl(f.proofImageUrl);
                                    return (
                                        <Row
                                            key={`${f.crewId}-${f.checkInId ?? k}`}
                                            first={k === 0}
                                            onPress={() => handleCrewPress(f.crewId)}
                                            left={photo
                                                ? <Image source={{ uri: photo }} style={styles.thumb} />
                                                : <View style={styles.newsIcon}><Ionicons name="checkmark-circle" size={20} color={V4.red} /></View>}
                                            title={`${f.nickname ?? '멤버'}님이 체크인했어요`}
                                            sub={[f.actionTitle, f.crewName, timeAgo(f.checkinTime ?? f.checkinDate)].filter(Boolean).join(' · ')}
                                        />
                                    );
                                })}
                                {recruiting ? (
                                    <Row
                                        first={acts.length === 0}
                                        onPress={() => handleCrewPress(recruiting.crewId)}
                                        left={<View style={styles.newsIcon}><Ionicons name="people" size={20} color="#8B6CFF" /></View>}
                                        title={`${recruiting.crewName} ${recruiting.maxMembers - recruiting.currentMembersCount}명 모집`}
                                        sub={recruiting.recruitEndDate ? `${monthDay(recruiting.recruitEndDate)}까지` : '지금 모집 중'}
                                    />
                                ) : null}
                            </Card>
                        </Animated.View>
                    )}
                </Animated.View>
            ) : (
                <Animated.View key={view} entering={FadeIn.duration(220)} style={styles.pane}>
                    {list.length === 0 ? (
                        <Card style={styles.empty}>
                            <Ionicons name="people-outline" size={30} color={V4.ink4} />
                            <Text style={styles.muted}>
                                {view === 'mine' ? '참여 중인 크루가 없어요.' : '시작을 기다리는 크루가 없어요.'}
                            </Text>
                            <Button label="크루 둘러보기" variant="secondary" onPress={() => router.push('/crew/SearchCrewScreen' as any)} style={styles.innerBtn} />
                        </Card>
                    ) : (
                        <>
                            <Text style={styles.count}>
                                {view === 'mine' ? `참여 중인 크루 ${list.length}개` : `시작을 기다리는 크루 ${list.length}개`}
                            </Text>
                            <Card padding={18} style={styles.listCard}>
                                {list.map((c, k) => crewRow(
                                    c,
                                    k,
                                    [c.isLeader ? '리더' : null, `멤버 ${c.currentMembersCount ?? 0}`,
                                        view === 'waiting' && c.startDate ? `${monthDay(c.startDate)} 시작` : null]
                                        .filter(Boolean).join(' · '),
                                ))}
                            </Card>
                        </>
                    )}
                </Animated.View>
            )}
        </CrewScreen>
    );
}

const styles = StyleSheet.create({
    flex: { flex: 1 },
    pane: { gap: 14 },

    banner: { borderRadius: R4.card, borderCurve: 'continuous', overflow: 'hidden', backgroundColor: V4.red, paddingBottom: 14 },
    slide: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 18, paddingTop: 20, paddingBottom: 14 },
    slideIcon: {
        width: 52, height: 52, borderRadius: 16, borderCurve: 'continuous',
        backgroundColor: '#FFFFFFF2', alignItems: 'center', justifyContent: 'center',
    },
    slideTitle: { ...T.h, fontFamily: 'WantedSans-Bold', fontSize: 19, lineHeight: 25, color: '#FFFFFF' },
    slideSub: { ...T.small, fontSize: 13, lineHeight: 18, color: '#FFFFFFE6', marginTop: 3 },
    slideCta: { backgroundColor: '#FFFFFF38', borderRadius: R4.full, paddingHorizontal: 12, paddingVertical: 7 },
    slideCtaText: { ...T.caption, fontSize: 12.5, lineHeight: 17, color: '#FFFFFF' },
    dots: { flexDirection: 'row', justifyContent: 'center', gap: 5 },
    dot: { height: 6, borderRadius: 3, backgroundColor: '#FFFFFF' },

    section: { gap: 10 },

    hero: { paddingHorizontal: 4, paddingTop: 6, paddingBottom: 8, minHeight: 150 },
    eyebrow: { ...T.bodyB, color: V4.ink2 },
    display: { ...T.hero, fontSize: 33, lineHeight: 42, letterSpacing: -1.4, color: V4.ink, marginTop: 6 },
    crowd: { position: 'absolute', right: -6, bottom: -4, flexDirection: 'row', alignItems: 'flex-end' },
    crowdMid: { marginLeft: -14 },

    listCard: { paddingVertical: 8 },
    innerBtn: { marginTop: 10, height: 54, alignSelf: 'stretch' },
    createBtn: { backgroundColor: V4.bg, height: 56 },
    muted: { ...T.body, color: V4.ink3, marginTop: 6 },
    count: { ...T.bodyB, color: V4.ink2, paddingHorizontal: 4 },

    thumb: { width: 50, height: 50, borderRadius: 14, backgroundColor: V4.surface },
    newsIcon: {
        width: 50, height: 50, borderRadius: 14, borderCurve: 'continuous',
        backgroundColor: V4.surface, alignItems: 'center', justifyContent: 'center',
    },
    empty: { alignItems: 'center', gap: 10, paddingVertical: 28 },
});
