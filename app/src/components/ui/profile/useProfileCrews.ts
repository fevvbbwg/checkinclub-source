import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import homeService from '@services/HomeService';
import crewService from '@/services/CrewService';
import type { Crew } from '@/types/profile';

export interface CrewSide {
    /** 크루 순위표에서 내 순위 — 순위표가 없으면 null */
    rank: number | null;
    /** 오늘 할 일 상태 — 이 크루 목표에 오늘 할 일이 없으면 null */
    today: 'done' | 'wait' | null;
}

/**
 * 프로필 '내 크루' 칸이 크루 목록 밖에서 더 끌어오는 것.
 * 순위는 크루별 순위표에서, 오늘 상태는 홈 데이터의 오늘 할 일을 크루 목표로 묶어서 본다.
 */
export function useProfileCrews(crews: Crew[], userId: number) {
    const [side, setSide] = useState<Record<number, CrewSide>>({});
    const key = crews.map((c) => c.crewId).join(',');

    useFocusEffect(useCallback(() => {
        if (!key || !userId) return;
        let alive = true;
        const ids = key.split(',').map(Number);

        Promise.all([
            homeService.getDashboard().catch(() => null),
            ...ids.map((id) => crewService.getCrewLeaderboard(id).catch(() => [] as any[])),
        ]).then(([home, ...boards]) => {
            if (!alive) return;
            const next: Record<number, CrewSide> = {};
            ids.forEach((id, i) => {
                const board = (boards[i] as any[]) ?? [];
                const k = board.findIndex((e) => e?.userId === userId);
                const rank = k < 0 ? null : Number(board[k].rank ?? k + 1);

                let today: CrewSide['today'] = null;
                const goal = (home as any)?.activeGoals?.find((g: any) => g.crewId === id);
                if (goal) {
                    const tasks = ((home as any)?.todayTasks ?? []).filter((t: any) => t.goalId === goal.goalId);
                    if (tasks.length > 0) today = tasks.every((t: any) => t.status === 'COMPLETED') ? 'done' : 'wait';
                }
                next[id] = { rank, today };
            });
            setSide(next);
        });
        return () => { alive = false; };
    }, [key, userId]));

    return side;
}
