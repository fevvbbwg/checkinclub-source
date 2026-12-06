import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import goalService from '@services/goalService';
import { GoalResponse } from '@/types/goal';

export function useArchivedGoals() {
    const [goals, setGoals] = useState<GoalResponse[]>([]);
    const [loading, setLoading] = useState(true);

    const load = useCallback(async () => {
        try {
            setLoading(true);
            const result = await goalService.getArchivedGoals();
            setGoals(result);
        } catch {
            setGoals([]);
        } finally {
            setLoading(false);
        }
    }, []);

    useFocusEffect(
        useCallback(() => {
            load();
        }, [load])
    );

    return { goals, loading, reload: load };
}
