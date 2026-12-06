import { useCallback, useState, useEffect } from 'react';
import { useLocalSearchParams, useRouter, useFocusEffect } from 'expo-router';
import crewService from '@/services/CrewService';
import goalService from '@/services/goalService';
import profileService from '@/services/profileService';
import { Alert } from 'react-native';
import type { ProfileResponse } from '@/types/profile';
import type { TabType } from '@/types/crew';

export const useMyCrew = () => {
    const params = useLocalSearchParams();
    const router = useRouter();

    const crewId = Number(params.id);

    const TABS: TabType[] = ['dashboard', 'feed', 'member', 'analysis', 'notice', 'profile'];
    const initialTab = TABS.includes(params.tab as TabType) ? (params.tab as TabType) : 'dashboard';
    const [activeTab, setActiveTab] = useState<TabType>(initialTab);
    // 같은 화면에 다른 탭으로 다시 들어오면 그 탭으로 맞춘다
    useEffect(() => {
        if (TABS.includes(params.tab as TabType)) setActiveTab(params.tab as TabType);
    }, [params.tab]);
    const [crewDetail, setCrewDetail] = useState<any>(null);
    const [realMembers, setRealMembers] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [designModalVisible, setDesignModalVisible] = useState(false);
    const [feeds, setFeeds] = useState<any[]>([]);
    const [myGoal, setMyGoal] = useState<any>(null);
    const [todayTasks, setTodayTasks] = useState<any>(null);
    const [leaderboard, setLeaderboard] = useState<any[]>([]);
    const [myProfile, setMyProfile] = useState<ProfileResponse | null>(null);

    const loadCrewData = useCallback(async () => {
        if (!crewId) return;
        setLoading(true);
        try {
            const [detail, membersData, feedData, goalData, leaderboardData, profileData] = await Promise.all([
                crewService.getCrewDetail(crewId),
                crewService.getCrewMembers(crewId),
                crewService.getCrewFeed(crewId),
                goalService.getMyGoalInCrew(crewId).catch(() => null),
                crewService.getCrewLeaderboard(crewId).catch(() => []),
                profileService.getMyProfile().catch(() => null),
            ]);
            const normalizedFeeds = (feedData ?? []).map((f: any) => ({
                ...f,
                nickname: f.nickname ?? f.memberNickname ?? f.userNickname ?? f.username ?? f.name ?? null,
                profileImageUrl: f.profileImageUrl ?? f.memberProfileImageUrl ?? f.userProfileImageUrl ?? null,
                checkinDate: f.checkinDate ?? f.checkinTime ?? f.createdAt ?? null,
            }));
            if (__DEV__ && normalizedFeeds.length > 0) {
                console.log('[CrewFeed] raw sample:', JSON.stringify(feedData[0], null, 2));
            }
            setCrewDetail(detail);
            setRealMembers(membersData);
            setFeeds(normalizedFeeds);
            setMyGoal(goalData);
            setLeaderboard(leaderboardData ?? []);
            setMyProfile(profileData);

            if (goalData?.goalId) {
                const kstToday = new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
                const todayData = await goalService.getGoalDayTasks(goalData.goalId, kstToday).catch(() => null);
                setTodayTasks(todayData);
            } else {
                setTodayTasks(null);
            }
        } catch (error) {
            console.log('크루 데이터 로드 실패:', error);
        } finally {
            setLoading(false);
        }
    }, [crewId]);

    useFocusEffect(
        useCallback(() => {
            loadCrewData();
        }, [loadCrewData])
    );

    const crewStatus: string = crewDetail?.status ?? 'RECRUITING';

    const crewInfo = {
        title: crewDetail?.name || '',
        crewGoal: crewDetail?.crewGoal || crewDetail?.name || '',
        description: crewDetail?.description || '설명을 불러오는 중입니다.',
        rule: '매일 오전 6시~8시, 1개 이상 Action 인증',
        myName: myProfile?.nickname || myProfile?.username || '나',
        myLevel: `LV ${Math.min(10, myProfile?.vehicleLevel ?? 1)}`,
        consecutiveDays: myProfile?.currentStreak ?? 0,
        coverImageUrl: crewDetail?.coverImageUrl,
        // 요약 헤더용 — 비어 있으면 화면에서 그 줄을 뺀다
        trackTheme: crewDetail?.trackTheme ?? crewDetail?.category ?? null,
        goalLine: (crewDetail?.crewGoal && crewDetail.crewGoal !== crewDetail?.name
            ? crewDetail.crewGoal
            : String(crewDetail?.description ?? '').split('\n')[0]) || '',
    };

    const memberProgress = crewDetail?.members || [
        { id: 1, name: '나', progress: 0, isMe: true },
    ];

    const todayDoneMap: Record<number, boolean> = {};
    (todayTasks?.tasks ?? []).forEach((t: any) => {
        if (t.actionId != null) todayDoneMap[t.actionId] = t.status === 'COMPLETED' || !!t.hasCheckIn;
    });
    const todayTotalCount = todayTasks?.totalTaskCount ?? 0;
    const todayCompletedCount = todayTasks?.completedTaskCount ?? 0;
    const todayAllDone = todayTotalCount > 0 && todayCompletedCount >= todayTotalCount;

    const myActions =
        myGoal?.actions?.map((action: any) => ({
            id: action.actionId,
            title: action.title,
            desc: action.description ?? '',
            difficultyLevel: action.difficultyLevel ?? 1,
            recurrenceRule: action.recurrenceRule ?? 'DAILY',
            currentStreak: action.currentStreak ?? 0,
            completionRate: action.completionRate ?? 0,
            successfulCheckins: action.successfulCheckins ?? 0,
            kind: action.kind ?? 'EXECUTION',
            todayDone: !!todayDoneMap[action.actionId],
        })) || [];

    const members = realMembers.map((member: any) => ({
        id: member.userId,
        name: member.nickname || member.username,
        role: member.role,
        profileImageUrl: member.profileImageUrl,
        courseActions: member.courseActions || [],
    }));

    const isLeader =
        crewDetail?.isLeader === true ||
        realMembers.some((m: any) => m.userId === myProfile?.userId && m.role === 'LEADER');

    const myCheckIns = crewDetail?.myCheckIns || [];
    const myNickname = myProfile?.nickname || myProfile?.username;
    const myFeeds = myNickname
        ? feeds.filter((f) => f.nickname === myNickname)
        : feeds.filter((f) => f.isMyCheckin === true);

    const handleGoToSettings = () => {
        router.push({
            pathname: '/crew/CrewSettingScreen',
            params: { id: String(crewId) },
        });
    };

    const handleGoToAiRedesign = () => {
        if (!myGoal?.goalId) {
            Alert.alert('안내', '먼저 레이스 코스를 설계해주세요.');
            return;
        }
        setDesignModalVisible(true);
    };

    const handleGoToCheckIn = (actionId: number) => {
        if (!myGoal?.goalId) {
            Alert.alert('안내', '먼저 레이스 코스를 설계해주세요.');
            return;
        }
        router.push({
            pathname: '/goal/[goalId]/GoalFeedScreen',
            params: { goalId: String(myGoal.goalId), focusActionId: String(actionId) },
        });
    };

    const handleToggleLike = async (checkInId: number, isLiked: boolean) => {
        setFeeds((prev) =>
            prev.map((f) =>
                f.checkInId === checkInId
                    ? { ...f, isLikedByMe: !isLiked, likeCount: Math.max(0, (f.likeCount ?? 0) + (isLiked ? -1 : 1)) }
                    : f
            )
        );
        try {
            if (isLiked) {
                await crewService.unlikeCheckIn(checkInId);
            } else {
                await crewService.likeCheckIn(checkInId);
            }
        } catch {
            setFeeds((prev) =>
                prev.map((f) =>
                    f.checkInId === checkInId
                        ? { ...f, isLikedByMe: isLiked, likeCount: Math.max(0, (f.likeCount ?? 0) + (isLiked ? 1 : -1)) }
                        : f
                )
            );
        }
    };

    const handleToggleReaction = async (checkInId: number, emoji: string) => {
        const isHeart = emoji === '❤️' || emoji === '\u2764\uFE0F';

        setFeeds((prev) =>
            prev.map((f) => {
                if (f.checkInId !== checkInId) return f;

                const myReactions = f.myReactions || [];
                const reactionCounts = { ...f.reactionCounts };
                const hasReacted = myReactions.includes(emoji);

                const nextReactions = hasReacted
                    ? myReactions.filter((r: string) => r !== emoji)
                    : [...myReactions, emoji];

                reactionCounts[emoji] = Math.max(0, (reactionCounts[emoji] || 0) + (hasReacted ? -1 : 1));

                return {
                    ...f,
                    myReactions: nextReactions,
                    reactionCounts,
                    ...(isHeart && {
                        isLikedByMe: !hasReacted,
                        likeCount: reactionCounts[emoji],
                    }),
                };
            })
        );

        try {
            await crewService.toggleReaction(checkInId, emoji);
            console.log(`[Reaction DB 저장 완] 체크인 ${checkInId} -> 이모지: ${emoji}`);
        } catch (error) {
            console.error('리액션 DB 반영 실패, 원래대로 롤백합니다.', error);

            setFeeds((prev) =>
                prev.map((f) => {
                    if (f.checkInId !== checkInId) return f;
                    const myReactions = f.myReactions || [];
                    const reactionCounts = { ...f.reactionCounts };
                    const hadReactedBefore = !myReactions.includes(emoji);

                    const rollbackReactions = hadReactedBefore
                        ? [...myReactions, emoji]
                        : myReactions.filter((r: string) => r !== emoji);

                    reactionCounts[emoji] = Math.max(0, (reactionCounts[emoji] || 0) + (hadReactedBefore ? 1 : -1));

                    return {
                        ...f,
                        myReactions: rollbackReactions,
                        reactionCounts,
                        ...(isHeart && {
                            isLikedByMe: hadReactedBefore,
                            likeCount: reactionCounts[emoji],
                        }),
                    };
                })
            );
            Alert.alert('오류', '이모지 반영 중 서버 통신에 실패했습니다.');
        }
    };

    // 댓글 화면 머리에 원글을 다시 그릴 수 있게 원글의 짧은 정보도 같이 넘긴다
    const handleOpenComments = (checkInId: number) => {
        const post = feeds.find((f) => f.checkInId === checkInId);
        router.push({
            pathname: '/crew/CrewComment',
            params: {
                checkInId: String(checkInId),
                ...(post ? {
                    author: post.nickname ?? '',
                    authorId: post.userId != null ? String(post.userId) : '',
                    avatar: post.profileImageUrl ?? '',
                    photo: post.proofImageUrl ?? '',
                    note: post.note ?? post.actionTitle ?? '',
                    at: post.checkinTime ?? post.checkinDate ?? '',
                } : {}),
            },
        });
    };

    return {
        crewId,
        activeTab,
        setActiveTab,
        crewInfo,
        crewStatus,
        memberProgress,
        myActions,
        members,
        feeds,
        myCheckIns,
        myFeeds,
        myProfile,
        leaderboard,
        isLeader,
        loading,
        loadCrewData,
        myGoalId: myGoal?.goalId ?? null,
        myGoalProgress: myGoal
            ? {
                completionRate: Math.round(myGoal.completionRate ?? 0),
                dDayLabel: myGoal.dDayLabel ?? (myGoal.daysRemaining != null ? `D-${myGoal.daysRemaining}` : null),
            }
            : null,
        todayAllDone,
        todayCompletedCount,
        todayTotalCount,
        handleGoToSettings,
        handleGoToAiRedesign,
        handleGoToCheckIn,
        handleToggleLike,
        handleToggleReaction,
        handleOpenComments,
        designModalVisible,
        setDesignModalVisible,
        onDesignSuccess: loadCrewData,
    };
};
