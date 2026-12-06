import type { CheckInFeedItem } from '@/types/goal';
import { isDone } from '@utils/checkinInsights';

/** 체크인 기록에서 숫자를 뽑는 규칙들. 모두 실제 기록만으로 계산하고, 없는 값은 만들지 않는다 */

const DAY = 86_400_000;
const toTime = (d: string) => Date.parse(`${d}T00:00:00Z`);
const toDate = (t: number) => new Date(t).toISOString().slice(0, 10);

/** 인정된 체크인만 — 기록 화면과 같은 기준 */
export function successful(items: CheckInFeedItem[]) {
    return items.filter((c) => !!(c.checkinDate || c.checkinTime) && isDone(c));
}

export const dayOf = (c: CheckInFeedItem) => (c.checkinDate || c.checkinTime || '').slice(0, 10);

/** 체크인한 날짜(YYYY-MM-DD) → 그날 체크인 수 */
export function dayCounts(items: CheckInFeedItem[]) {
    const m = new Map<string, number>();
    successful(items).forEach((c) => {
        const d = dayOf(c);
        m.set(d, (m.get(d) ?? 0) + 1);
    });
    return m;
}

export interface Run { start: string; end: string; days: number }

/** 하루도 빠짐없이 이어진 구간들. 오래된 순 */
export function runs(days: Iterable<string>): Run[] {
    const sorted = [...new Set(days)].sort();
    const out: Run[] = [];
    let cur: Run | null = null;
    for (const d of sorted) {
        if (cur && toTime(d) - toTime(cur.end) === DAY) {
            cur.end = d;
            cur.days += 1;
        } else {
            if (cur) out.push(cur);
            cur = { start: d, end: d, days: 1 };
        }
    }
    if (cur) out.push(cur);
    return out;
}

export function longestRun(days: Iterable<string>): Run | null {
    let best: Run | null = null;
    for (const r of runs(days)) if (!best || r.days > best.days) best = r;
    return best;
}

/**
 * 복귀 성공 — 7일 넘게 쉬었다가 다시 14일을 내리 이어 간 적이 있는지.
 * 지금 그 길 위에 있으면 이어 간 날 수를 돌려준다.
 */
export function comeback(days: Iterable<string>): { done: boolean; best: number } {
    const rs = runs(days);
    let best = 0;
    for (let i = 1; i < rs.length; i++) {
        const gap = (toTime(rs[i].start) - toTime(rs[i - 1].end)) / DAY - 1;
        if (gap >= 7) best = Math.max(best, rs[i].days);
    }
    return { done: best >= 14, best };
}

export function monthDay(d: string) {
    const [, m, dd] = d.split('-').map(Number);
    return `${m}월 ${dd}일`;
}

export function season(month: number) {
    if (month >= 3 && month <= 5) return '봄';
    if (month >= 6 && month <= 8) return '여름';
    if (month >= 9 && month <= 11) return '가을';
    return '겨울';
}

export { toDate, toTime, DAY };
