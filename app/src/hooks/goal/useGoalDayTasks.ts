import { useCallback, useEffect, useState } from 'react';
import goalService from '@services/goalService';
import { GoalDayTasksResponse } from '../../types/goal';

export const useGoalDayTasks = (goalId: number, date: string | null) => {
    const [data, setData] = useState<GoalDayTasksResponse | null>(null);
    const [loading, setLoading] = useState(false);

    const loadDayTasks = useCallback(async () => {
        if (!goalId || !date) {
            setData(null);
            return;
        }

        try {
            setLoading(true);
            const result = await goalService.getGoalDayTasks(goalId, date);
            setData(result);
        } catch (error) {
            console.log('goal day tasks load error', error);
            setData(null);
        } finally {
            setLoading(false);
        }
    }, [goalId, date]);

    useEffect(() => {
        loadDayTasks();
    }, [loadDayTasks]);

    return {
        data,
        loading,
        loadDayTasks,
    };
};