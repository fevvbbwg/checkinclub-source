import { useEffect, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import crewService, { CrewMyListResponse } from '@services/CrewService';

export const useCrewPreview = () => {
    const router = useRouter();
    const params = useLocalSearchParams();
    const crewId = Number(params.id);

    const [crewDetail, setCrewDetail] = useState<any>(null);
    // 상세 응답엔 정원 · 카테고리 · 날짜가 없어서 목록 응답에서 같은 크루를 찾아 채운다
    const [listItem, setListItem] = useState<CrewMyListResponse | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchCrewDetail = async () => {
            if (!crewId || Number.isNaN(crewId)) {
                setLoading(false);
                return;
            }

            setLoading(true);
            try {
                const [data, all] = await Promise.all([
                    crewService.getCrewDetail(crewId),
                    crewService.getAllCrews().catch(() => [] as CrewMyListResponse[]),
                ]);
                setCrewDetail(data);
                setListItem((Array.isArray(all) ? all : []).find((c) => c.crewId === crewId) ?? null);
            } catch (error) {
                console.log('크루 미리보기 조회 실패:', error);
            } finally {
                setLoading(false);
            }
        };

        fetchCrewDetail();
    }, [crewId]);

    const handleGoBack = () => {
        router.back();
    };

    const handleJoinCrew = () => {
        if (!crewId || Number.isNaN(crewId)) return;

        router.push({
            pathname: '/crew/CrewJoinScreen',
            params: { id: String(crewId) },
        });
    };

    return {
        loading,
        crewDetail,
        listItem,
        actions: {
            handleGoBack,
            handleJoinCrew,
        },
    };
};
