import { useCallback, useEffect, useState } from 'react';
import goalService from '@services/goalService';
import { GoalFeedResponse } from '../../types/goal';

export type GoalFeedFilterType = 'ALL' | 'EXECUTION' | 'MEASUREMENT';

export const useGoalFeed = (goalId: number) => {
    const [data, setData] = useState<GoalFeedResponse | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [filter, setFilter] = useState<GoalFeedFilterType>('ALL');

    const loadFeed = useCallback(async (nextFilter?: GoalFeedFilterType) => {
        try {
            setLoading(true);
            setError(null);
            const result = await goalService.getGoalFeed(goalId, nextFilter ?? filter);
            setData(result);
        } catch (error: any) {
            console.log('goal feed error', error?.response?.data || error);
            setError('목표별 피드를 불러오지 못했어요.');
        } finally {
            setLoading(false);
        }
    }, [goalId, filter]);

    useEffect(() => {
        if (!goalId || Number.isNaN(goalId)) return;
        loadFeed(filter);
    }, [goalId, filter, loadFeed]);

    return {
        data,
        loading,
        error,
        filter,
        setFilter,
        loadFeed,
    };
};