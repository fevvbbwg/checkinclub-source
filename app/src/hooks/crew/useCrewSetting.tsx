import { useEffect, useState } from 'react';
import { Alert, Share } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import crewService from '@services/CrewService';

export const useCrewSettings = () => {
    const router = useRouter();
    const params = useLocalSearchParams();
    const crewId = Number(params.id);

    const [crewName, setCrewName] = useState('');
    const [crewCategory, setCrewCategory] = useState('');
    const [crewDescription, setCrewDescription] = useState('');
    const [isPublic, setIsPublic] = useState(true);

    const [members, setMembers] = useState<any[]>([]);
    const [inviteCode, setInviteCode] = useState('');
    const [inviteLoading, setInviteLoading] = useState(false);

    const [isLeader, setIsLeader] = useState(false);
    const [loading, setLoading] = useState(false);

    const fetchMembers = async () => {
        try {
            if (!crewId) return;
            const data = await crewService.getCrewMembers(crewId);
            const mappedMembers = data.map((member: any) => ({
                id: member.userId,
                name: member.nickname || member.username,
                role: member.role === 'LEADER' ? '리더' : '레이서',
                isMe: false,
                profileImageUrl: member.profileImageUrl,
            }));
            setMembers(mappedMembers);
        } catch (error) {
            console.log('크루 멤버 조회 실패:', error);
        }
    };

    useEffect(() => {
        const fetchCrewSettingsData = async () => {
            try {
                if (!crewId || Number.isNaN(crewId)) return;

                setLoading(true);

                const [crewDetail, myCrews] = await Promise.all([
                    crewService.getCrewDetail(crewId),
                    crewService.getMyCrews(),
                ]);

                setCrewName(crewDetail?.name ?? '');
                setCrewCategory(crewDetail?.crewType ?? '');
                setCrewDescription(crewDetail?.description ?? '');
                setIsPublic(crewDetail?.isPublic ?? true);

                await fetchMembers();

                const currentCrew = myCrews.find((crew) => crew.crewId === crewId);
                setIsLeader(currentCrew?.isLeader ?? false);
            } catch (error) {
                console.log('크루 설정 데이터 조회 실패:', error);
            } finally {
                setLoading(false);
            }
        };

        fetchCrewSettingsData();
    }, [crewId]);

    const handleGoBack = () => {
        router.back();
    };

    const handleUpdateCrewInfo = async () => {
        Alert.alert('안내', '크루 정보 수정 기능은 다음 단계에서 연결하면 됩니다.');
    };

    const handleKickMember = (userId: number, name: string) => {
        Alert.alert(
            '멤버 강퇴',
            `${name}님을 정말 강퇴하시겠어요?`,
            [
                { text: '취소', style: 'cancel' },
                {
                    text: '강퇴',
                    style: 'destructive',
                    onPress: async () => {
                        try {
                            setLoading(true);
                            await crewService.kickMember(crewId, userId);
                            Alert.alert('완료', `${name}님을 강퇴했습니다.`);
                            await fetchMembers();
                        } catch (error: any) {
                            console.error('강퇴 실패:', error);
                            Alert.alert('오류', error?.response?.data?.message || '멤버 강퇴에 실패했습니다.');
                        } finally {
                            setLoading(false);
                        }
                    },
                },
            ]
        );
    };

    const handleCreateInviteCode = async () => {
        try {
            if (!crewId || Number.isNaN(crewId)) {
                Alert.alert('오류', '크루 정보를 찾을 수 없어요.');
                return;
            }

            setInviteLoading(true);

            const result = await crewService.createInvite(crewId, {
                maxUses: 10,
                expiresInDays: 7,
            });

            setInviteCode(result?.inviteCode ?? '');
            Alert.alert('완료', '초대코드가 생성되었어요.');
        } catch (error) {
            console.error('초대코드 생성 실패:', error);
            Alert.alert('오류', '초대코드 생성에 실패했어요.');
        } finally {
            setInviteLoading(false);
        }
    };

    const handleCopyInviteCode = async () => {
        if (!inviteCode) {
            Alert.alert('안내', '복사할 초대코드가 없어요.');
            return;
        }
        await Clipboard.setStringAsync(inviteCode);
        Alert.alert('복사 완료', '초대코드가 복사되었어요.');
    };

    const handleShareInviteCode = async () => {
        if (!inviteCode) {
            Alert.alert('안내', '먼저 초대코드를 생성해주세요.');
            return;
        }
        await Share.share({
            message: `CheckInClub 크루에 초대합니다!\n초대코드: ${inviteCode}\n앱에서 '초대코드로 가입'을 눌러 입력해주세요.`,
        });
    };

    const handleDeleteCrew = () => {
        const actionText = isLeader ? '삭제' : '탈퇴';
        const confirmMessage = isLeader
            ? '정말 크루를 삭제하시겠어요? 삭제 후 복구할 수 없어요.'
            : '정말 크루를 탈퇴하시겠어요?';

        Alert.alert(
            `크루 ${actionText}`,
            confirmMessage,
            [
                { text: '취소', style: 'cancel' },
                {
                    text: actionText,
                    style: 'destructive',
                    onPress: async () => {
                        try {
                            if (!crewId || Number.isNaN(crewId)) {
                                Alert.alert('오류', '크루 정보를 찾을 수 없어요.');
                                return;
                            }

                            const result = await crewService.leaveCrew(crewId);

                            Alert.alert(
                                '완료',
                                result?.message ||
                                result?.data?.message ||
                                `크루를 ${actionText}했습니다.`
                            );

                            router.replace('/crew/FindCrewScreen');
                        } catch (error) {
                            console.error(`크루 ${actionText} 실패:`, error);
                            Alert.alert('오류', `크루 ${actionText}에 실패했어요.`);
                        }
                    },
                },
            ]
        );
    };

    const dangerButtonText = isLeader ? '크루 삭제하기' : '크루 탈퇴하기';

    return {
        crewId,
        isLeader,
        formState: {
            crewName,
            setCrewName,
            crewCategory,
            setCrewCategory,
            crewDescription,
            setCrewDescription,
            isPublic,
            setIsPublic,
        },
        members,
        inviteState: {
            inviteCode,
            inviteLoading,
        },
        dangerButtonText,
        loading,
        actions: {
            handleGoBack,
            handleUpdateCrewInfo,
            handleKickMember,
            handleDeleteCrew,
            handleCreateInviteCode,
            handleCopyInviteCode,
            handleShareInviteCode,
        },
    };
};