import { useCallback, useEffect, useState } from 'react';
import goalService from '@services/goalService';
import { GoalCheckinsResponse } from '../../types/goal';

export const useGoalCheckins = (goalId: number) => {
    const [data, setData] = useState<GoalCheckinsResponse | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const loadData = useCallback(async () => {
        try {
            setLoading(true);
            setError(null);
            const result = await goalService.getGoalCheckins(goalId);
            setData(result);
        } catch (error: any) {
            console.log('goal checkins error', error?.response?.data || error);
            setError('목표별 체크인을 불러오지 못했어요.');
        } finally {
            setLoading(false);
        }
    }, [goalId]);

    useEffect(() => {
        loadData();
    }, [loadData]);

    return {
        data,
        loading,
        error,
        loadData,
    };
};