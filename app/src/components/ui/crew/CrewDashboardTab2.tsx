import React, { useEffect, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import Animated, {
    useAnimatedProps,
    useSharedValue,
    withDelay,
    withSpring,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';

import crewService, { CrewNotice } from '@/services/CrewService';
import Card from '@components/v4/Card';
import Button from '@components/v4/Button';
import MorphText from '@components/v4/MorphText';
import { Spring, T, V4 } from '@/constants/v4';
import type { TabType } from '@/types/crew';
import CrewTrack from './CrewTrack';
import { MemberFace, monthDay, quietDayLine, rise, Row, SaysCard, SectionHead, StatTiles, timeAgo } from './CrewKit';

const ACircle = Animated.createAnimatedComponent(Circle);

/** 오늘 진행률 고리. 0 에서 스프링으로 감기고, 끝은 둥글게 */
function Ring({ percent }: { percent: number }) {
    const size = 124;
    const stroke = 10;
    const r = (size - stroke) / 2;
    const circ = 2 * Math.PI * r;
    const p = useSharedValue(0);

    useEffect(() => {
        p.value = withDelay(200, withSpring(Math.max(0, Math.min(100, percent)), Spring.gentle));
    }, [percent, p]);

    const arc = useAnimatedProps(() => ({
        strokeDashoffset: circ * (1 - Math.max(0, p.value) / 100),
    }));

    return (
        <View style={styles.ring}>
            <Svg width={size} height={size}>
                <Defs>
                    <LinearGradient id="crewRing" x1="0" y1="0" x2="1" y2="1">
                        <Stop offset="0" stopColor={V4.red} />
                        <Stop offset="1" stopColor={V4.coral} />
                    </LinearGradient>
                </Defs>
                <Circle cx={size / 2} cy={size / 2} r={r} stroke={V4.surface2} strokeWidth={stroke} fill="none" />
                <ACircle
                    cx={size / 2}
                    cy={size / 2}
                    r={r}
                    stroke="url(#crewRing)"
                    strokeWidth={stroke}
                    fill="none"
                    strokeDasharray={circ}
                    strokeLinecap="round"
                    transform={`rotate(-90 ${size / 2} ${size / 2})`}
                    animatedProps={arc}
                />
            </Svg>
            <View style={styles.ringCenter}>
                <MorphText value={`${Math.round(percent)}%`} style={styles.ringBig} stagger={40} />
                <Text style={styles.ringSm}>오늘</Text>
            </View>
        </View>
    );
}

export default function CrewDashboardTab2(props: {
    crewId: number;
    memberProgress?: any[];
    myActions?: any[];
    feeds?: any[];
    members?: any[];
    leaderboard?: any[];
    myProfile?: { userId?: number; vehicleLevel?: number } | null;
    todayCompletedCount?: number;
    todayTotalCount?: number;
    handleGoToCheckIn?: (actionId: number) => void;
    onDesignClick?: () => void;
    onOpenTab?: (tab: TabType) => void;
    getFullImageUrl?: (url?: string | null) => string | null;
}) {
    const memberProgress = props.memberProgress ?? [];
    const myActions = props.myActions ?? [];
    const feeds = props.feeds ?? [];
    const members = props.members ?? [];
    const leaderboard = [...(props.leaderboard ?? [])].sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99));
    const { handleGoToCheckIn, onDesignClick, onOpenTab, getFullImageUrl, myProfile } = props;

    const [notice, setNotice] = useState<CrewNotice | null>(null);
    useEffect(() => {
        let alive = true;
        crewService.getNotices(props.crewId)
            .then((list) => {
                if (!alive) return;
                const sorted = [...list].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
                setNotice(sorted.find((n) => n.isPinned) ?? sorted[0] ?? null);
            })
            .catch(() => {});
        return () => { alive = false; };
    }, [props.crewId]);

    const me = memberProgress.find((m: any) => m.isMe);
    const myRate = Math.round(me?.progress ?? 0);
    const streak = myActions.reduce((max: number, a: any) => Math.max(max, a.currentStreak ?? 0), 0);
    const totalCheckins = myActions.reduce((sum: number, a: any) => sum + (a.successfulCheckins ?? 0), 0);

    const todayTotal = props.todayTotalCount ?? 0;
    const todayDone = props.todayCompletedCount ?? 0;
    const todayPct = todayTotal > 0 ? Math.round((todayDone / todayTotal) * 100) : 0;
    const pending = myActions.find((a: any) => !a.todayDone);
    const hasCourse = myActions.length > 0;
    const allDone = hasCourse && todayTotal > 0 && todayDone >= todayTotal;

    const headline = !hasCourse
        ? '아직 내 코스가 없어요.\n코스부터 설계해 볼까요?'
        : allDone
            ? '오늘 몫을\n다 끝냈어요'
            : todayDone > 0
                ? `좋아요, 남은 ${Math.max(0, todayTotal - todayDone)}개도\n이어서 가 볼까요?`
                : '오늘의 첫 체크인을\n시작해 볼까요?';

    // 오늘 코스 행동을 하나라도 끝낸 멤버
    const doneMembers = members.filter((m: any) =>
        (m.courseActions ?? []).some((a: any) => a.isCompleted ?? a.completed));

    const insight = quietDayLine(feeds, members.length);
    const leader = leaderboard[0];

    let i = 0;
    return (
        <View style={styles.root}>
            <Animated.View entering={rise(i++)}>
                <Card padding={22} style={styles.hero}>
                    <Ring percent={todayPct} />
                    <Text style={styles.headline}>{headline}</Text>
                    {!hasCourse ? (
                        <Button label="코스 설계하기" icon="sparkles" onPress={onDesignClick} style={styles.heroBtn} />
                    ) : allDone ? (
                        <Button label="내 코스 보기" variant="secondary" onPress={() => onOpenTab?.('profile')} style={styles.heroBtn} />
                    ) : (
                        <Button
                            label="체크인 하기"
                            onPress={() => pending && handleGoToCheckIn?.(pending.id)}
                            style={styles.heroBtn}
                        />
                    )}
                </Card>
            </Animated.View>

            <Animated.View entering={rise(i++)}>
                <StatTiles
                    items={[
                        { value: `${streak}일`, label: '연속' },
                        { value: `${totalCheckins}`, label: '누적' },
                        { value: `${myRate}%`, label: '달성률' },
                    ]}
                />
            </Animated.View>

            {members.length > 0 && (
                <Animated.View entering={rise(i++)}>
                    <Card padding={18} onPress={() => onOpenTab?.('member')}>
                        <SectionHead inCard icon="radio-button-on" title="오늘 체크인" right={`${doneMembers.length} / ${members.length}`} />
                        {doneMembers.length === 0 ? (
                            <Text style={styles.muted}>아직 오늘 체크인한 멤버가 없어요.</Text>
                        ) : (
                            <View style={styles.faces}>
                                {doneMembers.slice(0, 3).map((m: any, k: number) => (
                                    <View key={m.id ?? k} style={[styles.face, k > 0 && styles.faceOverlap]}>
                                        <MemberFace
                                            uri={getFullImageUrl?.(m.profileImageUrl)}
                                            seed={m.id ?? m.name}
                                            me={m.id != null && m.id === myProfile?.userId}
                                            size={40}
                                        />
                                    </View>
                                ))}
                                {doneMembers.length > 3 && <Text style={styles.more}>+{doneMembers.length - 3}</Text>}
                            </View>
                        )}
                    </Card>
                </Animated.View>
            )}

            {leader && (
                <Animated.View entering={rise(i++)}>
                    <Card padding={14}>
                        <CrewTrack
                            caption="지금 선두"
                            headline={`1위 ${leader.nickname ?? '레이서'}`}
                            racers={leaderboard.slice(0, 5).map((e: any) => ({
                                key: e.userId ?? e.nickname,
                                name: e.nickname,
                                rate: Math.round(e.completionRate ?? e.progress ?? 0),
                                seed: Number(e.userId ?? 0),
                                me: e.userId != null && e.userId === myProfile?.userId,
                                level: e.userId === myProfile?.userId ? myProfile?.vehicleLevel : undefined,
                            }))}
                        />
                    </Card>
                </Animated.View>
            )}

            {notice && (
                <Animated.View entering={rise(i++)}>
                    <Card padding={18}>
                        <SectionHead inCard title="공지" />
                        <Row
                            first
                            onPress={() => onOpenTab?.('notice')}
                            left={
                                <View style={styles.noticeIcon}>
                                    <Ionicons name={notice.isPinned ? 'pin' : 'megaphone'} size={18} color={V4.red} />
                                </View>
                            }
                            title={notice.title}
                            sub={[notice.authorNickname, monthDay(notice.createdAt)].filter(Boolean).join(' · ')}
                        />
                    </Card>
                </Animated.View>
            )}

            {leaderboard.length > 0 && (
                <Animated.View entering={rise(i++)}>
                    <Card padding={18}>
                        <SectionHead inCard icon="medal" iconColor="#E8A317" title="크루 순위" right="전체" onRightPress={() => onOpenTab?.('analysis')} />
                        {leaderboard.slice(0, 3).map((e: any, k: number) => (
                            <Row
                                key={e.userId ?? k}
                                first={k === 0}
                                left={
                                    <MemberFace
                                        uri={getFullImageUrl?.(e.profileImageUrl)}
                                        seed={e.userId ?? e.nickname}
                                        me={e.userId != null && e.userId === myProfile?.userId}
                                        size={42}
                                    />
                                }
                                title={`${e.rank ?? k + 1} · ${e.nickname ?? '레이서'}`}
                                sub={`달성 ${Math.round(e.completionRate ?? e.progress ?? 0)}%`}
                            />
                        ))}
                    </Card>
                </Animated.View>
            )}

            {insight && (
                <Animated.View entering={rise(i++)}>
                    <SaysCard text={insight.text} cta="코스 다시 짜기" onPress={onDesignClick} />
                </Animated.View>
            )}

            {feeds.length > 0 && (
                <Animated.View entering={rise(i++)}>
                    <Card padding={18}>
                        <SectionHead inCard title="최근 소식" right="전체" onRightPress={() => onOpenTab?.('feed')} />
                        {feeds.slice(0, 2).map((f: any, k: number) => {
                            const photo = getFullImageUrl?.(f.proofImageUrl);
                            return (
                                <Row
                                    key={f.checkInId ?? k}
                                    first={k === 0}
                                    onPress={() => onOpenTab?.('feed')}
                                    left={
                                        photo
                                            ? <Image source={{ uri: photo }} style={styles.thumb} />
                                            : <MemberFace uri={getFullImageUrl?.(f.profileImageUrl)} seed={f.userId ?? f.nickname} size={46} />
                                    }
                                    title={f.nickname ?? '멤버'}
                                    sub={[f.actionTitle, timeAgo(f.checkinTime ?? f.checkinDate)].filter(Boolean).join(' · ')}
                                />
                            );
                        })}
                    </Card>
                </Animated.View>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    root: { gap: 14 },

    hero: { alignItems: 'center' },
    ring: { width: 124, height: 124, alignItems: 'center', justifyContent: 'center' },
    ringCenter: { position: 'absolute', alignItems: 'center' },
    ringBig: { ...T.num, fontSize: 30, lineHeight: 34, color: V4.ink },
    ringSm: { ...T.caption, fontSize: 12, color: V4.ink3, marginTop: 2 },
    headline: { ...T.title, fontSize: 21, lineHeight: 29, color: V4.ink, textAlign: 'center', marginTop: 16 },
    heroBtn: { alignSelf: 'stretch', marginTop: 18, height: 56 },

    muted: { ...T.small, color: V4.ink3, marginTop: 6 },
    faces: { flexDirection: 'row', alignItems: 'center', marginTop: 8 },
    face: { borderRadius: 22 },
    faceOverlap: { marginLeft: -6 },
    more: { ...T.bodyB, color: V4.ink2, marginLeft: 8 },

    noticeIcon: {
        width: 46, height: 46, borderRadius: 14, borderCurve: 'continuous',
        backgroundColor: V4.redSoft, alignItems: 'center', justifyContent: 'center',
    },
    thumb: { width: 50, height: 50, borderRadius: 14, backgroundColor: V4.surface },
});
