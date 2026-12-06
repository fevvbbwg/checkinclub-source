import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import dashboardService from '@services/dashboardService';
import goalService from '@services/goalService';
import checkInService from '@services/checkinService';
import reportService from '@services/reportService';
import type { CheckInFeedItem, GoalResponse } from '@/types/goal';

export type MedalTier = 'PLATINUM' | 'GOLD' | 'SILVER' | 'BRONZE';
export interface EarnedMedal { tier: MedalTier; goalTitle: string }

const ORDER: MedalTier[] = ['PLATINUM', 'GOLD', 'SILVER', 'BRONZE'];

/** 오늘 날짜(한국 시간) 앞 7자리 — 이번 달 비교용 */
const thisMonth = () => new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().slice(0, 7);

/**
 * 프로필 카드가 프로필 API 밖에서 끌어오는 것들.
 * EXP 는 대시보드, 메달은 목표의 medalType, 활동 피드 · 이번 달 체크인은 내 체크인 기록, 새 리포트는 안 읽은 수.
 * 하나가 실패해도 나머지는 그대로 보여 준다.
 */
export function useProfileExtras() {
    const [exp, setExp] = useState<number | null>(null);
    const [medals, setMedals] = useState<EarnedMedal[] | null>(null);
    const [history, setHistory] = useState<CheckInFeedItem[] | null>(null);
    const [unread, setUnread] = useState<number | null>(null);

    useFocusEffect(useCallback(() => {
        let alive = true;
        dashboardService.getDashboard()
            .then((d) => alive && setExp(d.exp ?? 0))
            .catch(() => {});
        Promise.all([
            goalService.getMyGoals(true).catch(() => [] as GoalResponse[]),
            goalService.getArchivedGoals().catch(() => [] as GoalResponse[]),
        ]).then(([a, b]) => {
            if (!alive) return;
            const byId = new Map<number, GoalResponse>();
            [...(a ?? []), ...(b ?? [])].forEach((g) => byId.set(g.goalId, g));
            const list: EarnedMedal[] = [];
            byId.forEach((g) => {
                const t = (g as GoalResponse & { medalType?: string | null }).medalType;
                if (t && (ORDER as string[]).includes(t)) list.push({ tier: t as MedalTier, goalTitle: g.title });
            });
            list.sort((x, y) => ORDER.indexOf(x.tier) - ORDER.indexOf(y.tier));
            setMedals(list);
        });
        checkInService.getCheckInHistory()
            .then((h: CheckInFeedItem[]) => {
                if (!alive) return;
                const sorted = [...(h ?? [])].sort((x, y) =>
                    `${y.checkinDate}${y.checkinTime ?? ''}`.localeCompare(`${x.checkinDate}${x.checkinTime ?? ''}`));
                setHistory(sorted);
            })
            .catch(() => alive && setHistory([]));
        reportService.getUnreadCount()
            .then((n) => alive && setUnread(n ?? 0))
            .catch(() => {});
        return () => { alive = false; };
    }, []));

    const month = thisMonth();
    const monthCheckins = history ? history.filter((c) => c.checkinDate?.slice(0, 7) === month).length : null;

    return { exp, medals, history, unread, monthCheckins };
}
