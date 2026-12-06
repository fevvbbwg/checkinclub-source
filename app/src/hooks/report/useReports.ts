import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import reportService from '@services/reportService';
import { ReportDetail, ReportSummary } from '@/types/report';

/** 리포트 보관함 — 화면에 돌아올 때마다 다시 읽어 읽음 표시를 맞춘다 */
export function useReports() {
    const [reports, setReports] = useState<ReportSummary[]>([]);
    const [loading, setLoading] = useState(true);
    const [generating, setGenerating] = useState(false);

    const reload = useCallback(async () => {
        try {
            setLoading(true);
            const list = await reportService.getMyReports();
            setReports(Array.isArray(list) ? list : []);
        } catch {
            setReports([]);
        } finally {
            setLoading(false);
        }
    }, []);

    useFocusEffect(
        useCallback(() => {
            reload();
        }, [reload])
    );

    const generateWeekly = useCallback(async (): Promise<ReportDetail | null> => {
        try {
            setGenerating(true);
            const detail = await reportService.generateWeekly('current');
            await reload();
            return detail;
        } catch {
            return null;
        } finally {
            setGenerating(false);
        }
    }, [reload]);

    // 캘린더 플랜은 연결 전이면 서버가 이유를 알려 준다 — 그 문장을 그대로 띄운다
    const generateCalendar = useCallback(async (): Promise<ReportDetail | string> => {
        try {
            setGenerating(true);
            const detail = await reportService.generateCalendar();
            await reload();
            return detail;
        } catch (error: any) {
            return error?.response?.data?.message || '잠시 후 다시 시도해 주세요.';
        } finally {
            setGenerating(false);
        }
    }, [reload]);

    const togglePin = useCallback(async (reportId: number) => {
        setReports((prev) => prev.map((r) => (r.reportId === reportId ? { ...r, pinned: !r.pinned } : r)));
        try {
            await reportService.togglePin(reportId);
        } catch {
            reload();
        }
    }, [reload]);

    const remove = useCallback(async (reportId: number) => {
        setReports((prev) => prev.filter((r) => r.reportId !== reportId));
        try {
            await reportService.deleteReport(reportId);
        } catch {
            reload();
        }
    }, [reload]);

    return { reports, loading, generating, reload, generateWeekly, generateCalendar, togglePin, remove };
}
