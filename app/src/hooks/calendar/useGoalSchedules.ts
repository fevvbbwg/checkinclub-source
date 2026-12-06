import { useCallback, useEffect, useState } from 'react';
import { Alert } from 'react-native';
import calendarService from '@services/calendarService';
import { CalendarSchedule } from '@/types/calendar';

export function useGoalSchedules(goalId: number) {
    const [schedules, setSchedules] = useState<CalendarSchedule[]>([]);
    const [retrying, setRetrying] = useState(false);

    const load = useCallback(async () => {
        if (!goalId) return;
        try {
            setSchedules(await calendarService.getGoalSchedules(goalId));
        } catch {
            setSchedules([]);
        }
    }, [goalId]);

    useEffect(() => {
        load();
    }, [load]);

    const retry = useCallback(async () => {
        try {
            setRetrying(true);
            await calendarService.retryGoalSchedules(goalId);
            await load();
        } catch (error: any) {
            Alert.alert('일정 등록', error?.response?.data?.message || '다시 등록하지 못했어요.');
        } finally {
            setRetrying(false);
        }
    }, [goalId, load]);

    return { schedules, retrying, reload: load, retry };
}
