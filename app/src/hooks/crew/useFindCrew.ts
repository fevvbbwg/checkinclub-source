import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'expo-router';
import crewService, { CrewMyListResponse } from '@/services/CrewService';
import profileService from '@/services/profileService';
import { Alert } from 'react-native';

type CrewTab = 'my' | 'find';
export type GridColumns = 1 | 2 | 3;

export const STATUS_FILTERS = [
    { label: '전체',    value: null,          icon: 'apps-outline' as const },
    { label: '모집중',  value: 'RECRUITING',   icon: 'megaphone-outline' as const },
    { label: '레이스중', value: 'IN_PROGRESS',  icon: 'flame-outline' as const },
    { label: '완료',    value: 'COMPLETED',    icon: 'trophy-outline' as const },
];

export const useFindCrew = () => {
    const router = useRouter();

    const [activeTab, setActiveTabState] = useState<CrewTab>('my');
    const [allCrews, setAllCrews]       = useState<CrewMyListResponse[]>([]);
    const [myCrews, setMyCrews]         = useState<CrewMyListResponse[]>([]);
    const [myJoinedCrews, setMyJoinedCrews] = useState<CrewMyListResponse[]>([]);
    const [loading, setLoading]         = useState(false);
    const [searchKeyword, setSearchKeyword] = useState('');
    const [inviteCode, setInviteCode]   = useState('');

    const [myCategory,   setMyCategory]   = useState<string>('');
    const [findCategory, setFindCategory] = useState<string>('');

    const [selectedStatusIndex, setSelectedStatusIndex] = useState(0);

    const [myGridColumns,   setMyGridColumns]   = useState<GridColumns>(1);
    const [findGridColumns, setFindGridColumns] = useState<GridColumns>(1);

    const [profileImageUrl, setProfileImageUrl] = useState<string | null>(null);
    const [profileNickname, setProfileNickname] = useState<string>('');

    const fetchMyCrews = useCallback(async () => {
        setLoading(true);
        try {
            const data = await crewService.getMyCrews();
            const safe = Array.isArray(data) ? data : [];
            setMyJoinedCrews(safe);
            setMyCrews(safe);
        } catch {
            setMyJoinedCrews([]);
            setMyCrews([]);
        } finally {
            setLoading(false);
        }
    }, []);

    const fetchAllCrews = useCallback(async () => {
        setLoading(true);
        try {
            const data = await crewService.getAllCrews();
            setAllCrews(Array.isArray(data) ? data : []);
        } catch {
            setAllCrews([]);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchMyCrews();
        fetchAllCrews();
        profileService.getMyProfile()
            .then(p => {
                setProfileImageUrl(p.profileImageUrl ?? null);
                setProfileNickname(p.nickname ?? '');
            })
            .catch(() => {});
    }, [fetchMyCrews, fetchAllCrews]);

    const myCategories = useMemo(() =>
        Array.from(new Set(myCrews.map(c => c.trackTheme).filter(Boolean))) as string[],
    [myCrews]);

    const allCategories = useMemo(() =>
        Array.from(new Set(allCrews.map(c => c.trackTheme).filter(Boolean))) as string[],
    [allCrews]);

    const filteredMyCrews = useMemo(() => {
        let result = myCrews;
        if (myCategory) result = result.filter(c => c.trackTheme === myCategory);
        if (searchKeyword.trim()) {
            const kw = searchKeyword.toLowerCase();
            result = result.filter(c => c.crewName.toLowerCase().includes(kw));
        }
        return result;
    }, [myCrews, myCategory, searchKeyword]);

    const filteredAllCrews = useMemo(() => {
        let result = allCrews;
        if (findCategory) result = result.filter(c => c.trackTheme === findCategory);
        if (searchKeyword.trim()) {
            const kw = searchKeyword.toLowerCase();
            result = result.filter(c => c.crewName.toLowerCase().includes(kw));
        }
        const statusValue = STATUS_FILTERS[selectedStatusIndex].value;
        if (statusValue) result = result.filter(c => c.status === statusValue);
        return result;
    }, [allCrews, findCategory, searchKeyword, selectedStatusIndex]);

    const setActiveTab = (tab: CrewTab) => {
        setActiveTabState(tab);
        setSearchKeyword('');
        if (tab === 'my') {
            setMyCategory('');
        } else {
            setFindCategory('');
            setSelectedStatusIndex(0);
        }
    };

    const handleCrewPress = (crewId: number) => {
        const isJoined = myJoinedCrews.some(c => c.crewId === crewId);
        if (isJoined) {
            router.push({ pathname: '/crew/DetailCrewScreen', params: { id: String(crewId) } });
        } else {
            router.push({ pathname: '/crew/CrewPreviewScreen', params: { id: String(crewId) } });
        }
    };

    const handleCreateCrew = () => router.push('/crew/CreateCrewScreen');

    const handleJoinByInvite = async () => {
        if (!inviteCode.trim()) { Alert.alert('안내', '초대코드를 입력해주세요.'); return; }
        try {
            await crewService.joinByInvite({ inviteCode: inviteCode.trim() });
            Alert.alert('가입 완료', '크루에 성공적으로 가입했어요.');
            setInviteCode('');
            setActiveTab('my');
            await fetchMyCrews();
        } catch {
            Alert.alert('오류', '초대코드 가입에 실패했어요.');
        }
    };

    return {
        activeTab,
        setActiveTab,
        myCrews: filteredMyCrews,
        allCrews: filteredAllCrews,
        crews: activeTab === 'my' ? filteredMyCrews : filteredAllCrews,
        myJoinedCrews,
        loading,
        searchKeyword, setSearchKeyword,
        inviteCode, setInviteCode,
        myCategories,
        allCategories,
        myCategory,   setMyCategory,
        findCategory, setFindCategory,
        selectedStatusIndex, setSelectedStatusIndex,
        myGridColumns,   setMyGridColumns,
        findGridColumns, setFindGridColumns,
        handleJoinByInvite,
        handleCrewPress,
        handleCreateCrew,
        profileImageUrl,
        profileNickname,
    };
};
