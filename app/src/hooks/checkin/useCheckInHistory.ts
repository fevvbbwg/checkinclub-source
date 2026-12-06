import { useCallback, useEffect, useState } from 'react';
import checkInService from '@services/checkinService';
import { CheckInFeedItem } from '../../types/goal';

export type CheckInFilterType = 'ALL' | 'EXECUTION' | 'MEASUREMENT';
export const useCheckInHistory = () => {
    const [items, setItems] = useState<CheckInFeedItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [filter, setFilter] = useState<'ALL' | 'EXECUTION' | 'MEASUREMENT'>('ALL');

    const loadHistory = useCallback(async () => {
        try {
            setLoading(true);
            setError(null);
            const data = await checkInService.getCheckInHistory();
            setItems(data);
        } catch (error: any) {
            console.log('checkin history error', error?.response?.data || error);
            setError('체크인 기록을 불러오지 못했어요.');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadHistory();
    }, [loadHistory]);

    const filteredItems =
        filter === 'ALL' ? items : items.filter((item) => item.actionKind === filter);

    return {
        items: filteredItems,
        loading,
        error,
        loadHistory,
        filter,
        setFilter,
    };
};