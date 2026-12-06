import { useCallback, useEffect, useState } from 'react';
import checkInService from '@services/checkinService';
import { CheckInFeedItem } from '../../types/goal';

export type FeedFilterType = 'ALL' | 'EXECUTION' | 'MEASUREMENT';

export const useCheckInFeed = () => {
    const [items, setItems] = useState<CheckInFeedItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [filter, setFilter] = useState<FeedFilterType>('ALL');

    const loadFeed = useCallback(async (nextFilter?: FeedFilterType) => {
        try {
            setLoading(true);
            setError(null);
            const data = await checkInService.getCheckInFeed(nextFilter ?? filter);
            setItems(data);
        } catch (error: any) {
            console.log('checkin feed error', error?.response?.data || error);
            setError('체크인 피드를 불러오지 못했어요.');
        } finally {
            setLoading(false);
        }
    }, [filter]);

    useEffect(() => {
        loadFeed(filter);
    }, [filter, loadFeed]);

    const changeFilter = (next: FeedFilterType) => {
        setFilter(next);
    };

    return {
        items,
        loading,
        error,
        loadFeed,
        filter,
        setFilter: changeFilter,
    };
};