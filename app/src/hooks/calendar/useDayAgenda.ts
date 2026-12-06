import { useCallback, useEffect, useState } from 'react';
import calendarService from '@services/calendarService';
import { AgendaDay } from '@/types/calendar';

// 고른 날짜의 개인 일정(바쁜 구간)과 체크인클럽 실행 일정 — 연결 전이면 connected 가 false
export function useDayAgenda(date: string) {
    const [connected, setConnected] = useState<boolean | null>(null);
    const [agenda, setAgenda] = useState<AgendaDay | null>(null);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        calendarService.getStatus()
            .then((s) => setConnected(s.connected))
            .catch(() => setConnected(false));
    }, []);

    const load = useCallback(async () => {
        if (!connected || !date) {
            setAgenda(null);
            return;
        }
        try {
            setLoading(true);
            const days = await calendarService.getAgenda(date, 1);
            setAgenda(days[0] ?? null);
        } catch {
            setAgenda(null);
        } finally {
            setLoading(false);
        }
    }, [connected, date]);

    useEffect(() => {
        load();
    }, [load]);

    return { connected, agenda, loading, reload: load };
}
