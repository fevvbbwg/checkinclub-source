import React, { useCallback, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { Canvas, LinearGradient, Rect, vec } from '@shopify/react-native-skia';
import notificationService from '@services/notificationService';
import { resolveImageUrl } from '@utils/image';
import { TabType } from '@/types/crew';
import type { ProfileResponse } from '@/types/profile';
import { R4, T, V4 } from '@/constants/v4';

import CrewDashboardTab from './CrewDashboardTab2';
import CrewFeedTab from './CrewFeedTab2';
import CrewMemberTab from './CrewMemberTab2';
import CrewAnalysisTab from './CrewAnalysisTab2';
import CrewProfileTab from './CrewMyCourseTab';
import CrewNoticeTab from './CrewNoticeTab2';
import CourseDesignModal from './CourseDesignModal';
import IconButton from '@components/v4/IconButton';
import { CrewScreen, CrewTabs, fullImageUrl, Pill, rise, SaysCard, StatTiles, useThemeLabels } from './CrewKit';

interface CrewViewProps {
    crewId: number;
    activeTab: TabType;
    setActiveTab: (tab: TabType) => void;

    crewInfo: any;
    crewStatus?: string;
    memberProgress: any[];
    myActions: any[];
    members: any[];
    feeds: any[];
    myCheckIns: any[];
    myFeeds: any[];
    myProfile: ProfileResponse | null;
    leaderboard: any[];

    isLeader: boolean;
    loading?: boolean;
    loadCrewData?: () => void;
    myGoalId?: number | null;
    myGoalProgress?: { completionRate: number; dDayLabel: string | null } | null;
    todayAllDone?: boolean;
    todayCompletedCount?: number;
    todayTotalCount?: number;

    handleGoToSettings: () => void;
    handleGoToAiRedesign?: () => void;
    handleGoToCheckIn?: (actionId: number) => void;
    handleToggleLike: (checkInId: number, isLiked: boolean) => void;
    handleToggleReaction: (checkInId: number, emoji: string) => void;
    handleOpenComments: (checkInId: number) => void;

    designModalVisible: boolean;
    setDesignModalVisible: (visible: boolean) => void;
    onDesignSuccess: () => void;
}

const TABS: { key: TabType; label: string }[] = [
    { key: 'dashboard', label: '대시보드' },
    { key: 'feed', label: '피드' },
    { key: 'member', label: '멤버' },
    { key: 'analysis', label: '분석' },
    { key: 'notice', label: '공지' },
    { key: 'profile', label: '내 코스' },
];

const BANNER: Record<string, { icon: React.ComponentProps<typeof Ionicons>['name']; message: string }> = {
    RECRUITING: { icon: 'megaphone-outline', message: '모집 기간이에요. 레이스 코스를 미리 확인해 두세요.' },
    WAITING_TO_START: { icon: 'time-outline', message: '레이스 시작을 기다리는 중이에요.' },
    COMPLETED: { icon: 'trophy-outline', message: '레이스가 끝났어요.' },
};

/** 안 읽은 알림이 있는지 — 불러오지 못하면 점을 띄우지 않는다 */
function useHasUnread() {
    const [has, setHas] = useState(false);
    useFocusEffect(useCallback(() => {
        let alive = true;
        notificationService.getNotifications()
            .then((list) => alive && setHas(list.some((n) => !n.read)))
            .catch(() => alive && setHas(false));
        return () => { alive = false; };
    }, []));
    return has;
}

function Bell() {
    const unread = useHasUnread();
    return (
        <View>
            <IconButton icon="notifications-outline" onPress={() => router.push('/notification/NotificationScreen' as any)} />
            {unread && <View style={styles.bellDot} pointerEvents="none" />}
        </View>
    );
}

/** 표지 위 그라디언트 — 사진이 있으면 아래로 어두워지고, 없으면 빨강에서 코랄로 칠한다 */
function CoverShade({ w, h, photo }: { w: number; h: number; photo: boolean }) {
    return (
        <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
            <Rect x={0} y={0} width={w} height={h}>
                {photo ? (
                    <LinearGradient start={vec(0, h * 0.3)} end={vec(0, h)} colors={['#0F0C1E00', '#0F0C1EBF']} />
                ) : (
                    <LinearGradient start={vec(0, 0)} end={vec(w, h)} colors={[V4.red, V4.coral]} />
                )}
            </Rect>
        </Canvas>
    );
}

/** 크루 요약 머리 — 표지 · 분야 · 이름 · 한 줄 목표, 그 아래 숫자 세 칸 */
function CrewSummary({
    crewInfo,
    memberCount,
    actionCount,
    onRedesign,
}: {
    crewInfo: any;
    memberCount: number;
    actionCount: number;
    onRedesign?: () => void;
}) {
    const themeLabel = useThemeLabels();
    const [box, setBox] = useState({ w: 0, h: 0 });
    const [failed, setFailed] = useState(false);
    const cover = !failed ? resolveImageUrl(crewInfo.coverImageUrl) || null : null;
    const theme = themeLabel(crewInfo.trackTheme);

    return (
        <>
            <Animated.View entering={rise(0)}>
                <View
                    style={styles.cover}
                    onLayout={(e) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
                >
                    {cover ? (
                        <Image source={{ uri: cover }} style={StyleSheet.absoluteFill} resizeMode="cover" onError={() => setFailed(true)} />
                    ) : null}
                    {box.w > 0 && <CoverShade w={box.w} h={box.h} photo={!!cover} />}
                    {!cover && (
                        <Text style={styles.coverLetter} pointerEvents="none">{String(crewInfo.title || '?').slice(0, 1)}</Text>
                    )}
                    <View style={styles.coverBody}>
                        {!!theme && <Pill label={theme} tone="acc" />}
                        <Text style={styles.coverTitle} numberOfLines={1}>{crewInfo.title}</Text>
                        {!!crewInfo.goalLine && <Text style={styles.coverSub} numberOfLines={1}>{crewInfo.goalLine}</Text>}
                    </View>
                </View>
            </Animated.View>

            <Animated.View entering={rise(1)}>
                <StatTiles
                    items={[
                        { value: `${memberCount}명`, label: '멤버' },
                        { value: `${actionCount}개`, label: '미션' },
                        { value: `${crewInfo.consecutiveDays ?? 0}일`, label: '연속' },
                    ]}
                />
            </Animated.View>

            {onRedesign ? (
                <Animated.View entering={rise(2)}>
                    <SaysCard
                        label="지금 페이스에 맞게 미션을 다시 짜 드려요"
                        text="AI 감독관에게 코스 재설계 받기"
                        onPress={onRedesign}
                    />
                </Animated.View>
            ) : null}
        </>
    );
}

export default function DetailCrewView(props: CrewViewProps) {
    const {
        crewId,
        activeTab,
        setActiveTab,
        crewInfo,
        crewStatus = 'RECRUITING',
        memberProgress,
        myActions,
        members,
        feeds,
        myCheckIns,
        myFeeds,
        myProfile,
        leaderboard,
        isLeader,
        handleGoToCheckIn,
        handleToggleLike,
        handleToggleReaction,
        handleOpenComments,
        designModalVisible,
        setDesignModalVisible,
        onDesignSuccess,
    } = props;

    const isRaceActive = crewStatus === 'IN_PROGRESS';
    const banner = isRaceActive ? null : BANNER[crewStatus] ?? BANNER.RECRUITING;
    const openDesign = () => setDesignModalVisible(true);

    const renderTabContent = () => {
        switch (activeTab) {
            case 'dashboard':
                return (
                    <CrewDashboardTab
                        crewId={crewId}
                        memberProgress={memberProgress}
                        myActions={myActions}
                        feeds={feeds}
                        members={members}
                        leaderboard={leaderboard}
                        myProfile={myProfile}
                        todayCompletedCount={props.todayCompletedCount}
                        todayTotalCount={props.todayTotalCount}
                        handleGoToCheckIn={handleGoToCheckIn}
                        onDesignClick={openDesign}
                        onOpenTab={setActiveTab}
                        getFullImageUrl={fullImageUrl}
                    />
                );
            case 'feed':
                return (
                    <CrewFeedTab
                        feeds={feeds}
                        currentUserId={myProfile?.userId}
                        enableReporting
                        getFullImageUrl={fullImageUrl}
                        onToggleLike={handleToggleLike}
                        onToggleReaction={handleToggleReaction}
                        onOpenComments={handleOpenComments}
                    />
                );
            case 'member':
                return (
                    <CrewMemberTab
                        members={members}
                        crewId={crewId}
                        feeds={feeds}
                        leaderboard={leaderboard}
                        myUserId={myProfile?.userId}
                        getFullImageUrl={fullImageUrl}
                    />
                );
            case 'analysis':
                return (
                    <CrewAnalysisTab
                        memberProgress={memberProgress}
                        leaderboard={leaderboard}
                        feeds={feeds}
                        members={members}
                        onDesignClick={openDesign}
                    />
                );
            case 'notice':
                return <CrewNoticeTab crewId={crewId} isLeader={isLeader} />;
            case 'profile':
                return (
                    <CrewProfileTab
                        crewInfo={crewInfo}
                        myCheckIns={myCheckIns}
                        myFeeds={myFeeds}
                        myProfile={myProfile}
                        myActions={myActions}
                        crewId={crewId}
                        myGoalId={props.myGoalId}
                        myGoalProgress={props.myGoalProgress}
                        todayAllDone={props.todayAllDone}
                        todayCompletedCount={props.todayCompletedCount}
                        todayTotalCount={props.todayTotalCount}
                        handleGoToCheckIn={handleGoToCheckIn}
                        getFullImageUrl={fullImageUrl}
                        onDesignClick={openDesign}
                    />
                );
            default:
                return null;
        }
    };

    return (
        <>
            <CrewScreen
                title={crewInfo.title}
                refreshing={!!props.loading && !!crewInfo.title}
                onRefresh={props.loadCrewData}
                right={
                    <>
                        {props.handleGoToSettings ? (
                            <IconButton icon="settings-outline" onPress={props.handleGoToSettings} />
                        ) : null}
                        <Bell />
                    </>
                }
            >
                {!!crewInfo.title && (
                    <CrewSummary
                        crewInfo={crewInfo}
                        memberCount={members.length}
                        actionCount={myActions.length}
                        onRedesign={props.myGoalId ? (props.handleGoToAiRedesign ?? openDesign) : undefined}
                    />
                )}

                <CrewTabs tabs={TABS} active={activeTab} onChange={setActiveTab} />

                {banner ? (
                    <View style={styles.banner}>
                        <Ionicons name={banner.icon} size={16} color={V4.ink2} />
                        <Text style={styles.bannerText}>{banner.message}</Text>
                    </View>
                ) : null}

                <Animated.View key={activeTab} entering={FadeIn.duration(220)}>
                    {renderTabContent()}
                </Animated.View>
            </CrewScreen>

            <CourseDesignModal
                visible={designModalVisible}
                crewId={crewId}
                goalTitle={crewInfo.crewGoal || crewInfo.title}
                onClose={() => setDesignModalVisible(false)}
                onSuccess={() => { setDesignModalVisible(false); onDesignSuccess(); }}
            />
        </>
    );
}

const styles = StyleSheet.create({
    bellDot: {
        position: 'absolute', top: 8, right: 9,
        width: 8, height: 8, borderRadius: 4,
        backgroundColor: V4.red, borderWidth: 1.5, borderColor: V4.bg,
    },

    cover: {
        height: 190, borderRadius: R4.card, borderCurve: 'continuous', overflow: 'hidden',
        backgroundColor: V4.surface, justifyContent: 'flex-end',
    },
    coverLetter: {
        position: 'absolute', top: 14, right: 20,
        fontFamily: 'WantedSans-Bold', fontSize: 72, lineHeight: 84, color: '#FFFFFF40',
    },
    coverBody: { padding: 16, gap: 4, alignItems: 'flex-start' },
    coverTitle: { ...T.title, fontSize: 21, lineHeight: 27, color: '#FFFFFF', marginTop: 4 },
    coverSub: { ...T.small, fontSize: 13, lineHeight: 18, color: '#FFFFFFE6' },

    banner: {
        flexDirection: 'row', alignItems: 'center', gap: 8,
        backgroundColor: V4.bg, borderRadius: R4.md, borderCurve: 'continuous',
        paddingHorizontal: 16, paddingVertical: 12,
    },
    bannerText: { flex: 1, ...T.small, color: V4.ink2 },
});
