import { useCallback, useState } from 'react';
import goalService from '@services/goalService';
import { AIDesignHistoryItem } from '@/types/goal';

export function useGoalAIHistory(goalId: number) {
    const [history, setHistory] = useState<AIDesignHistoryItem[]>([]);
    const [loading, setLoading] = useState(false);

    const loadHistory = useCallback(async () => {
        try {
            setLoading(true);
            const result = await goalService.getGoalAIHistory(goalId);
            setHistory(result.items ?? []);
        } catch {
            setHistory([]);
        } finally {
            setLoading(false);
        }
    }, [goalId]);

    return { history, loading, loadHistory };
}
