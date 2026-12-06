import { useCallback, useEffect, useState } from 'react';
import goalService from '@services/goalService';
import type { GoalResponse } from '../../types/goal';

/**
 * 기록 화면의 목표 목록 — 끝난 목표까지. 달성률 · 여정 맵에 쓴다.
 * 못 불러와도 기록 화면은 그대로 보여야 하니 알림 없이 빈 목록으로 둔다.
 */
export const useRecordGoals = () => {
    const [goals, setGoals] = useState<GoalResponse[] | null>(null);

    const load = useCallback(async () => {
        try {
            const list = await goalService.getMyGoals(true);
            setGoals(list.filter((g) => g.status !== 'DELETED'));
        } catch {
            setGoals([]);
        }
    }, []);

    useEffect(() => {
        load();
    }, [load]);

    return { goals, reloadGoals: load };
};
