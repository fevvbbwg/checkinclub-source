import type { CheckInFeedItem } from '@/types/goal';

const DAY = 24 * 60 * 60 * 1000;
const toTime = (d: string) => Date.parse(`${d}T00:00:00Z`);
const toDate = (t: number) => new Date(t).toISOString().slice(0, 10);

export type StreakRun = { start: string; end: string; days: number };

/** 체크인이 있었던 날짜를 오름차순으로 */
export function activeDates(items: CheckInFeedItem[]) {
    return [...new Set(items.map((i) => i.checkinDate.slice(0, 10)))].sort();
}

/** 연속으로 이어진 구간. 가장 긴 구간이 맨 앞 */
export function streakRuns(items: CheckInFeedItem[]): StreakRun[] {
    const runs: StreakRun[] = [];
    activeDates(items).forEach((date) => {
        const run = runs[runs.length - 1];
        if (run && toTime(date) - toTime(run.end) === DAY) {
            run.end = date;
            run.days += 1;
        } else {
            runs.push({ start: date, end: date, days: 1 });
        }
    });
    return runs.sort((a, b) => b.days - a.days);
}

/** 올해 달별 활동 일수 */
export function monthlyDays(items: CheckInFeedItem[], year: number) {
    const counts = Array.from({ length: 12 }, () => 0);
    activeDates(items).forEach((date) => {
        if (Number(date.slice(0, 4)) === year) counts[Number(date.slice(5, 7)) - 1] += 1;
    });
    return counts;
}

/** 날짜 사이의 하루하루. 연속 끊김 띠를 그릴 때 쓴다 */
export function dayRange(from: string, to: string) {
    const days: string[] = [];
    for (let t = toTime(from); t <= toTime(to); t += DAY) days.push(toDate(t));
    return days;
}
