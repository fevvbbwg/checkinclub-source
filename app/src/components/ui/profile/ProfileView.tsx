import { VEHICLE_LEVELS } from '@/constants/vehicle';
import React, { useState } from 'react';
import { ActivityIndicator, Alert, Image, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, ZoomIn } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import authService from '@services/authService';
import { resolveImageUrl } from '@utils/image';
import Screen from '@components/v4/Screen';
import Card from '@components/v4/Card';
import Press from '@components/v4/Press';
import Progress from '@components/v4/Progress';
import MorphText from '@components/v4/MorphText';
import Segment from '@components/v4/Segment';
import ErrorState from '@components/v4/state/ErrorState';
import IconButton from '@components/v4/IconButton';
import { CrewInitial, Pill } from '@components/ui/crew/CrewKit';
import { statusLabel } from '@components/ui/checkin/recordKit';
import { isDone } from '@utils/checkinInsights';
import Supervisor from '@components/supervisor/Supervisor';
import { BODY_COLORS } from '@components/supervisor/config';
import { SHAPES } from '@components/supervisor/shapes';
import { useSupervisor } from '@/context/SupervisorContext';
import { FeedActivity, ProfileResponse } from '../../../types/profile';
import { R4, T, V4 } from '@/constants/v4';
import { clampLevel } from '@components/race/carShapes';
import { MedalTier, useProfileExtras } from './useProfileExtras';
import { useProfileCrews } from './useProfileCrews';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

const rise = (i: number) => FadeInDown.delay(60 + i * 60).springify().damping(18);
const num = (n: number) => n.toLocaleString('ko-KR');

// 메달 색은 등급 자체를 뜻하므로 토큰 대신 금속색을 쓴다
const MEDAL: Record<MedalTier, { label: string; color: string }> = {
    PLATINUM: { label: '플래티넘', color: '#8E9BC4' },
    GOLD: { label: '금메달', color: '#F2A91E' },
    SILVER: { label: '은메달', color: '#A3AAB8' },
    BRONZE: { label: '동메달', color: '#C77B45' },
};

interface ProfileViewProps {
    activeTab: 'crew' | 'feed';
    setActiveTab: (tab: 'crew' | 'feed') => void;
    profile: ProfileResponse;
    feedActivities: FeedActivity[];
    loading: boolean;
    error?: boolean;
    loadProfile?: () => void;
}

/** "45%" 같은 문자열 진행률을 숫자로 */
function pctOf(v: unknown) {
    const n = parseFloat(String(v ?? '0'));
    return Number.isNaN(n) ? 0 : n;
}

/** 프로필 — 감독관과 이름, 진화 바, 숫자 세 장, 내 크루 · 활동 피드, 메달, 이번 달, 바로가기 */
export default function ProfileView({ activeTab, setActiveTab, profile, loading, error, loadProfile }: ProfileViewProps) {
    const router = useRouter();
    const { supervisor } = useSupervisor();
    const { exp, medals, history, unread, monthCheckins } = useProfileExtras();
    const [photoFailed, setPhotoFailed] = useState(false);

    const level = clampLevel(profile.vehicleLevel);
    const carNow = VEHICLE_LEVELS[level - 1];
    const carNext = VEHICLE_LEVELS[level];
    const xpPct = carNext && exp !== null
        ? Math.max(0, Math.min(((exp - carNow.requiredExp) / (carNext.requiredExp - carNow.requiredExp)) * 100, 100))
        : exp !== null ? 100 : 0;
    const crews = profile.crews ?? [];
    const crewSide = useProfileCrews(crews, profile.userId);
    const handle = profile.userHandle || '@guest';
    const photo = profile.profileImageUrl && !photoFailed ? resolveImageUrl(profile.profileImageUrl) : null;

    const colorLabel = BODY_COLORS.find((c) => c.key.toLowerCase() === supervisor.color.toLowerCase())?.label;
    const shapeLabel = SHAPES[supervisor.shape]?.label;
    const supervisorSub = [supervisor.name, [colorLabel, shapeLabel].filter(Boolean).join(' ')].filter(Boolean).join(' · ');

    const menu: { label: string; sub?: string; href: string; icon: IconName; color: string; tint: string }[] = [
        { label: '내 감독관', sub: supervisorSub, href: '/supervisor', icon: 'sparkles', color: '#8B6CFF', tint: 'rgba(139,108,255,0.14)' },
        { label: '내 차고', sub: `${carNow.name} · ${level} / ${VEHICLE_LEVELS.length}`, href: '/profile/garage', icon: 'car-sport', color: V4.red, tint: 'rgba(245,38,74,0.12)' },
        { label: '퍼스널 리포트', sub: unread ? `새 리포트 ${unread}개` : undefined, href: '/report/shelf', icon: 'document-text', color: V4.red, tint: 'rgba(245,38,74,0.12)' },
        { label: '프로필 편집', href: '/profile/profile-edit', icon: 'pencil', color: '#16A085', tint: 'rgba(22,160,133,0.14)' },
        { label: '내 레이스 현황', sub: `진행 중 ${num(profile.activeGoalsCount ?? 0)}개`, href: '/profile/race-records', icon: 'flag', color: '#16A085', tint: 'rgba(22,160,133,0.14)' },
        { label: '체크인 기록', sub: '통계 · 맵 · 타임라인 · 필름', href: '/checkin/records', icon: 'radio-button-on', color: V4.red, tint: 'rgba(245,38,74,0.12)' },
        { label: '메달 · 배지 도감', sub: medals?.length ? `받은 메달 ${medals.length}개` : undefined, href: '/profile/medals', icon: 'medal', color: '#E8A317', tint: 'rgba(232,163,23,0.14)' },
        { label: '올해 리캡', sub: `${new Date().getFullYear()}년 내 기록`, href: '/recap', icon: 'film', color: '#9B6BFF', tint: 'rgba(155,107,255,0.14)' },
        { label: '내 크루 목록', sub: `${crews.length}개`, href: '/profile/my-crews', icon: 'people', color: '#4D8DFF', tint: 'rgba(77,141,255,0.14)' },
        { label: '설정', href: '/profile/settings', icon: 'settings', color: '#4D8DFF', tint: 'rgba(77,141,255,0.14)' },
    ];

    // 받은 메달이 앞, 남는 칸은 최장 연속 · 누적 체크인으로 채운다
    const earned = medals ?? [];
    const medalCells: { key: string; icon: IconName; color: string; title: string; sub: string; on: boolean }[] = [
        ...earned.slice(0, 2).map((m, i) => ({
            key: `m${i}`, icon: 'medal' as IconName, color: MEDAL[m.tier].color, title: MEDAL[m.tier].label, sub: m.goalTitle, on: true,
        })),
        { key: 'streak', icon: 'flame', color: V4.coral, title: '최장 연속', sub: `${num(profile.longestStreak ?? 0)}일`, on: (profile.longestStreak ?? 0) > 0 },
        { key: 'checkin', icon: 'radio-button-on', color: V4.red, title: '체크인', sub: `${num(profile.completedCheckinsCount ?? 0)}회`, on: (profile.completedCheckinsCount ?? 0) > 0 },
    ];

    const recent = (history ?? []).slice(0, 5);

    const handleLogout = () => {
        Alert.alert('로그아웃할까요?', '다시 로그인하면 기록은 그대로 있어요.', [
            { text: '취소', style: 'cancel' },
            {
                text: '로그아웃',
                style: 'destructive',
                onPress: async () => {
                    try {
                        await authService.logout();
                    } catch {}
                    router.replace('/login/LoginScreen' as any);
                },
            },
        ]);
    };

    // 탈퇴는 개인정보 설정 화면에서 확인을 거쳐 요청한다
    const handleDeleteAccount = () => router.push('/profile/privacy-settings' as any);

    if (loading && !profile.userId) {
        return (
            <View style={styles.loading}>
                <ActivityIndicator color={V4.red} />
                <Text style={styles.loadingText}>프로필을 불러오는 중...</Text>
            </View>
        );
    }

    // 한 번도 받지 못했으면 빈 기본값(@guest · LV 1) 대신 오류만 보여 준다
    if (error && !profile.userId) {
        return (
            <Screen aura right={<IconButton icon="settings-outline" onPress={() => router.push('/profile/settings' as any)} />}>
                <ErrorState
                    fill
                    title="프로필을 불러오지 못했어요"
                    body="로그인이 만료됐거나 네트워크 문제일 수 있어요."
                    onRetry={() => loadProfile?.()}
                />
                <Press scale={0.96} onPress={handleLogout} style={styles.logoutLink} accessibilityRole="button">
                    <Text style={styles.logoutLinkText}>다시 로그인하기</Text>
                </Press>
            </Screen>
        );
    }

    return (
        <Screen
            aura
            right={<IconButton icon="settings-outline" onPress={() => router.push('/profile/settings' as any)} />}
        >
            {error && (
                <Animated.View entering={rise(0)}>
                    <Card tone="red" style={styles.errorCard}>
                        <Ionicons name="cloud-offline-outline" size={20} color={V4.red} />
                        <View style={styles.flex}>
                            <Text style={styles.rowTitle}>프로필을 불러오지 못했어요</Text>
                            <Text style={styles.rowSub}>로그인이 만료됐거나 네트워크 문제일 수 있어요.</Text>
                        </View>
                        <Press style={styles.retry} scale={0.92} onPress={() => loadProfile?.()}>
                            <Text style={styles.retryText}>다시 시도</Text>
                        </Press>
                    </Card>
                </Animated.View>
            )}

            {/* 나 — 감독관이 얼굴 대신 앞에 선다 */}
            <Animated.View entering={rise(0)} style={styles.me}>
                <Press scale={0.94} onPress={() => router.push('/supervisor' as any)} accessibilityLabel="내 감독관">
                    <Supervisor config={supervisor} mood="happy" size={104} interactive={false} />
                    {!!photo && (
                        <Press
                            scale={0.9}
                            onPress={() => router.push('/profile/profile-edit' as any)}
                            style={styles.photoBadge}
                            accessibilityLabel="프로필 사진"
                        >
                            <Image onError={() => setPhotoFailed(true)} source={{ uri: photo }} style={styles.photo} />
                        </Press>
                    )}
                </Press>
                <Text style={styles.nickname} numberOfLines={1}>{profile.nickname || '레이서'}</Text>
                <Text style={styles.handle} numberOfLines={1}>{`${handle} · LV ${level} · ${carNow.name}`}</Text>
            </Animated.View>

            <Animated.View entering={rise(1)}>
                <Press scale={0.98} onPress={() => router.push('/profile/garage' as any)} accessibilityLabel="내 차고">
                    <Progress percent={xpPct} height={8} delay={240} />
                    <Text style={styles.xpText}>
                        {exp === null
                            ? ' '
                            : carNext
                                ? `다음 진화까지 ${num(Math.max(0, carNext.requiredExp - exp))} EXP`
                                : `가장 높은 단계예요 · 누적 ${num(exp)} EXP`}
                    </Text>
                </Press>
            </Animated.View>

            {/* 숫자 세 장 */}
            <Animated.View entering={rise(2)} style={styles.stats}>
                {[
                    { icon: 'flame' as IconName, n: profile.currentStreak ?? 0, unit: '일', l: '연속' },
                    { icon: 'radio-button-on' as IconName, n: profile.completedCheckinsCount ?? 0, unit: '회', l: '체크인' },
                    { icon: 'car-sport' as IconName, n: profile.totalDistance ?? 0, unit: 'km', l: '누적' },
                ].map((s) => (
                    <Card key={s.l} padding={14} style={styles.stat}>
                        <Ionicons name={s.icon} size={16} color={V4.red} />
                        <View style={styles.statValue}>
                            <MorphText value={s.n} style={styles.statNum} />
                            <Text style={styles.statUnit}>{s.unit}</Text>
                        </View>
                        <Text style={styles.statLabel}>{s.l}</Text>
                    </Card>
                ))}
            </Animated.View>

            {/* 내 크루 · 활동 피드 */}
            <Animated.View entering={rise(3)}>
                <Segment
                    tabs={['내 크루', '활동 피드']}
                    active={activeTab === 'crew' ? 0 : 1}
                    onChange={(i) => setActiveTab(i === 0 ? 'crew' : 'feed')}
                />
            </Animated.View>

            <Animated.View key={activeTab} entering={FadeIn.duration(220)}>
                {activeTab === 'crew' ? (
                    crews.length === 0 ? (
                        <Card style={styles.empty}>
                            <Ionicons name="people-outline" size={28} color={V4.ink4} />
                            <Text style={styles.emptyText}>아직 참여 중인 크루가 없어요</Text>
                            <Press scale={0.96} onPress={() => router.push('/crew/FindCrewScreen' as any)} style={styles.emptyCta}>
                                <Text style={styles.emptyCtaText}>크루 둘러보기</Text>
                            </Press>
                        </Card>
                    ) : (
                        <Card padding={0}>
                            {crews.map((crew, i) => {
                                const side = crewSide[crew.crewId];
                                const sub = [
                                    `멤버 ${num(crew.currentMembersCount ?? 0)}`,
                                    side?.rank ? `내 순위 ${side.rank}위` : null,
                                ].filter(Boolean).join(' · ');
                                return (
                                    <Press
                                        key={crew.crewId}
                                        scale={0.98}
                                        onPress={() => router.push({ pathname: '/crew/DetailCrewScreen', params: { id: String(crew.crewId) } } as any)}
                                        style={[styles.crewRow, i > 0 && styles.divider]}
                                    >
                                        <CrewInitial name={crew.crewName} size={42} />
                                        <View style={styles.flex}>
                                            <Text style={styles.rowTitle} numberOfLines={1}>{crew.crewName}</Text>
                                            <Text style={styles.rowSub} numberOfLines={1}>{sub}</Text>
                                            <Progress percent={pctOf(crew.progress)} height={6} delay={120 + i * 70} style={styles.crewBar} />
                                        </View>
                                        {side?.today === 'done' && <Pill label="오늘 완료" tone="acc" />}
                                        {side?.today === 'wait' && <Pill label="대기" />}
                                    </Press>
                                );
                            })}
                        </Card>
                    )
                ) : recent.length === 0 ? (
                    <Card style={styles.empty}>
                        <Ionicons name="pulse-outline" size={28} color={V4.ink4} />
                        <Text style={styles.emptyText}>{history === null ? '활동을 불러오는 중이에요' : '아직 체크인한 기록이 없어요'}</Text>
                    </Card>
                ) : (
                    <Card padding={0}>
                        <Text style={[styles.secTitle, styles.feedTitle]}>활동 피드</Text>
                        {recent.map((c, i) => (
                            <Press
                                key={c.checkInId ?? i}
                                scale={0.98}
                                onPress={() => router.push('/checkin/CheckInHistoryScreen?tab=log' as any)}
                                style={[styles.feedRow, i > 0 && styles.divider]}
                            >
                                <View style={styles.flex}>
                                    <Text style={styles.rowTitle} numberOfLines={1}>{c.actionTitle || '체크인'}</Text>
                                    <Text style={styles.rowSub} numberOfLines={1}>
                                        {[mdOf(c.checkinDate), c.goalTitle].filter(Boolean).join(' · ')}
                                    </Text>
                                </View>
                                {!!c.status && <Pill label={statusLabel(c.status)} tone={isDone(c) ? 'acc' : 'plain'} />}
                            </Press>
                        ))}
                    </Card>
                )}
            </Animated.View>

            {/* 메달 — 목표가 끝나며 받은 실제 결과만 */}
            <Animated.View entering={rise(4)}>
                <Card>
                    <View style={styles.secHead}>
                        <View style={styles.secTitleRow}>
                            <Ionicons name="medal" size={18} color={MEDAL.GOLD.color} />
                            <Text style={styles.secTitle}>메달</Text>
                        </View>
                        {medals !== null && <Text style={styles.secValue}>{earned.length}개</Text>}
                    </View>
                    <View style={styles.medals}>
                        {medalCells.map((m, i) => (
                            <Animated.View key={m.key} entering={ZoomIn.delay(260 + i * 70).springify().damping(12)} style={styles.medal}>
                                <View style={[styles.medalIcon, { backgroundColor: m.on ? `${m.color}22` : V4.surface }]}>
                                    <Ionicons name={m.icon} size={24} color={m.on ? m.color : V4.ink4} />
                                </View>
                                <Text style={styles.medalTitle} numberOfLines={1}>{m.title}</Text>
                                <Text style={styles.medalSub} numberOfLines={1}>{m.sub}</Text>
                            </Animated.View>
                        ))}
                    </View>
                    {medals !== null && earned.length === 0 && (
                        <Text style={styles.medalHint}>목표를 끝까지 달리면 결과에 따라 메달을 받아요</Text>
                    )}
                </Card>
            </Animated.View>

            {/* 이번 달 */}
            <Animated.View entering={rise(5)}>
                <Card>
                    <Text style={[styles.secTitle, styles.monthTitle]}>이번 달</Text>
                    <MonthRow label="체크인" value={monthCheckins === null ? '–' : `${num(monthCheckins)}회`} />
                    <MonthRow label="진행 중인 목표" value={`${num(profile.activeGoalsCount ?? 0)}개`} />
                    <MonthRow label="새 리포트" value={unread === null ? '–' : `${num(unread)}개`} />
                </Card>
            </Animated.View>

            {/* 바로가기 */}
            <Animated.View entering={rise(6)}>
                <Card padding={0}>
                    {menu.map((m, i) => (
                        <Press
                            key={m.href}
                            scale={0.98}
                            onPress={() => router.push(m.href as any)}
                            style={[styles.menuRow, i > 0 && styles.divider]}
                        >
                            <View style={[styles.menuIcon, { backgroundColor: m.tint }]}>
                                <Ionicons name={m.icon} size={18} color={m.color} />
                            </View>
                            <View style={styles.flex}>
                                <Text style={styles.rowTitle}>{m.label}</Text>
                                {!!m.sub && <Text style={styles.rowSub} numberOfLines={1}>{m.sub}</Text>}
                            </View>
                            <Ionicons name="chevron-forward" size={16} color={V4.ink4} />
                        </Press>
                    ))}
                </Card>
            </Animated.View>

            <Press scale={0.96} onPress={handleLogout} style={styles.logout}>
                <Text style={styles.logoutText}>로그아웃</Text>
            </Press>

            <Press scale={0.96} haptic="none" onPress={handleDeleteAccount} style={styles.danger}>
                <Text style={styles.dangerText}>회원 탈퇴 요청</Text>
            </Press>
        </Screen>
    );
}

function mdOf(date?: string) {
    const [, m, d] = (date ?? '').slice(0, 10).split('-').map(Number);
    return m && d ? `${m}월 ${d}일` : '';
}

function MonthRow({ label, value }: { label: string; value: string }) {
    return (
        <View style={styles.monthRow}>
            <Text style={styles.monthLabel}>{label}</Text>
            <Text style={styles.monthValue}>{value}</Text>
        </View>
    );
}

const styles = StyleSheet.create({
    flex: { flex: 1 },

    loading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, backgroundColor: V4.page },
    loadingText: { ...T.small, color: V4.ink3 },

    errorCard: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    logoutLink: { alignSelf: 'center', paddingVertical: 10, paddingHorizontal: 16 },
    logoutLinkText: { ...T.small, color: V4.ink3, textDecorationLine: 'underline' },
    retry: { backgroundColor: V4.red, borderRadius: R4.full, paddingHorizontal: 14, paddingVertical: 8 },
    retryText: { ...T.caption, color: V4.onRed },

    me: { alignItems: 'center', paddingTop: 4 },
    photoBadge: {
        position: 'absolute', right: -4, bottom: 0,
        width: 34, height: 34, borderRadius: 17, overflow: 'hidden',
        borderWidth: 2, borderColor: V4.bg, backgroundColor: V4.surface,
    },
    photo: { width: '100%', height: '100%' },
    nickname: { ...T.title, color: V4.ink, marginTop: 10 },
    handle: { ...T.small, color: V4.ink3, marginTop: 2 },

    xpText: { ...T.small, color: V4.ink3, textAlign: 'center', marginTop: 8 },

    stats: { flexDirection: 'row', gap: 10 },
    stat: { flex: 1, gap: 6 },
    statValue: { flexDirection: 'row', alignItems: 'flex-end', gap: 1, marginTop: 2 },
    statNum: { ...T.num, fontSize: 22, lineHeight: 27, color: V4.ink },
    statUnit: { ...T.bodyB, color: V4.ink, marginBottom: 2 },
    statLabel: { ...T.caption, color: V4.ink3 },

    secHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    secTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    secTitle: { ...T.h, color: V4.ink },
    secValue: { ...T.h, color: V4.ink, fontVariant: ['tabular-nums'] },

    medals: { flexDirection: 'row', marginTop: 16 },
    medal: { flex: 1, alignItems: 'center', gap: 3, paddingHorizontal: 2 },
    medalIcon: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
    medalTitle: { ...T.caption, color: V4.ink },
    medalSub: { ...T.caption, fontSize: 10, color: V4.ink3 },
    medalHint: { ...T.small, color: V4.ink3, textAlign: 'center', marginTop: 14 },

    monthTitle: { marginBottom: 10 },
    monthRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
    monthLabel: { ...T.body, color: V4.ink2 },
    monthValue: { ...T.bodyB, color: V4.ink, fontVariant: ['tabular-nums'] },

    menuRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18, paddingVertical: 14 },
    menuIcon: { width: 36, height: 36, borderRadius: 12, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center' },
    divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: V4.line },

    rowTitle: { ...T.bodyB, color: V4.ink },
    rowSub: { ...T.small, color: V4.ink3, marginTop: 2 },

    feedTitle: { paddingHorizontal: 18, paddingTop: 18, paddingBottom: 4 },
    feedRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18, paddingVertical: 12 },

    crewRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18, paddingVertical: 14 },
    crewBar: { marginTop: 8 },

    empty: { alignItems: 'center', gap: 10, paddingVertical: 28 },
    emptyText: { ...T.body, color: V4.ink3 },
    emptyCta: { backgroundColor: V4.surface, borderRadius: R4.full, paddingHorizontal: 16, paddingVertical: 9, marginTop: 2 },
    emptyCtaText: { ...T.bodyB, color: V4.ink },

    logout: { alignSelf: 'center', paddingHorizontal: 20, paddingVertical: 10, marginTop: 4 },
    logoutText: { ...T.bodyB, color: V4.ink2 },
    danger: { alignSelf: 'center', paddingHorizontal: 16, paddingVertical: 6 },
    dangerText: { ...T.small, color: V4.ink4, textDecorationLine: 'underline' },
});
