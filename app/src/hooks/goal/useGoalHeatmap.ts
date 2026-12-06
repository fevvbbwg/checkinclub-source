import { useCallback, useEffect, useState } from 'react';
import goalService from '@services/goalService';
import { GoalHeatmapResponse } from '../../types/goal';

export const useGoalHeatmap = (goalId: number) => {
    const [heatmap, setHeatmap] = useState<GoalHeatmapResponse | null>(null);
    const [loading, setLoading] = useState(false);

    const loadHeatmap = useCallback(async () => {
        if (!goalId || Number.isNaN(goalId)) return;

        try {
            setLoading(true);
            const data = await goalService.getGoalHeatmap(goalId);
            setHeatmap(data);
        } catch (error) {
            console.log('goal heatmap load error', error);
        } finally {
            setLoading(false);
        }
    }, [goalId]);

    useEffect(() => {
        loadHeatmap();
    }, [loadHeatmap]);

    return {
        heatmap,
        loading,
        loadHeatmap,
    };
};