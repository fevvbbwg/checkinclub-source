import { useCallback, useEffect, useState } from 'react';
import goalService from '@services/goalService';
import actionService from '@services/ActionService';
import { ActionResponse, GoalResponse } from '@/types/goal';

/** 목표 상세에 필요한 목표 정보와 코스(행동 목록). 둘 다 읽기만 한다 */
export function useGoalCourse(goalId: number) {
    const [goal, setGoal] = useState<GoalResponse | null>(null);
    const [actions, setActions] = useState<ActionResponse[]>([]);

    const load = useCallback(async () => {
        if (!goalId || Number.isNaN(goalId)) return;
        const [g, a] = await Promise.all([
            goalService.getGoal(goalId).catch(() => null),
            actionService.getActionsByGoal(goalId).catch(() => [] as ActionResponse[]),
        ]);
        setGoal(g);
        setActions(Array.isArray(a) ? [...a].sort((x, y) => (x.sequenceOrder ?? 999) - (y.sequenceOrder ?? 999)) : []);
    }, [goalId]);

    useEffect(() => {
        load();
    }, [load]);

    return { goal, actions, reload: load };
}
