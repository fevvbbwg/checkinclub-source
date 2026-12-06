import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import calendarService from '@services/calendarService';
import { TodayPace } from '@/types/calendar';

// 오늘 캘린더가 꽉 찼는지 — 홈에 돌아올 때마다 다시 본다
export function useTodayPace() {
    const [pace, setPace] = useState<TodayPace | null>(null);

    useFocusEffect(
        useCallback(() => {
            calendarService.getTodayPace().then(setPace).catch(() => setPace(null));
        }, [])
    );

    return pace;
}
