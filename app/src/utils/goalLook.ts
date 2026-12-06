import type { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import type { GoalResponse } from '@/types/goal';
import { V4 } from '@/constants/v4';

type IconName = ComponentProps<typeof Ionicons>['name'];

/** 카테고리 글자에서 아이콘과 색을 고른다. 모르는 카테고리는 깃발 */
export function categoryLook(category?: string | null): { icon: IconName; color: string } {
    const c = category ?? '';
    if (/운동|건강|러닝|헬스|다이어트/.test(c)) return { icon: 'barbell', color: '#FF5A6E' };
    if (/시험|자격|공부|학습/.test(c)) return { icon: 'ribbon', color: '#F59E0B' };
    if (/독서|책/.test(c)) return { icon: 'book', color: '#4D8DFF' };
    if (/커리어|일|업무|개발/.test(c)) return { icon: 'briefcase', color: '#F0506E' };
    if (/어학|영어|언어/.test(c)) return { icon: 'chatbubbles', color: '#8B6CFF' };
    if (/생활|습관|수면/.test(c)) return { icon: 'leaf', color: '#14B8A6' };
    if (/저축|재테크|돈|적금/.test(c)) return { icon: 'wallet', color: '#22A06B' };
    return { icon: 'flag', color: V4.red };
}

export const isGoalDone = (g: GoalResponse) => g.status === 'COMPLETED' || (g.checkInRate ?? 0) >= 100;

export const goalPercent = (g: GoalResponse) =>
    Math.max(0, Math.min(100, Math.round(g.checkInRate ?? g.completionRate ?? 0)));
