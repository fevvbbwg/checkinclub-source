import { useCallback, useEffect, useState } from 'react';
import reportService from '@services/reportService';
import { ReportDetail } from '@/types/report';

export function useReportDetail(reportId: number) {
    const [detail, setDetail] = useState<ReportDetail | null>(() => reportService.peek(reportId) ?? null);
    const [loading, setLoading] = useState(() => !reportService.peek(reportId));

    const load = useCallback(async () => {
        if (!reportId || Number.isNaN(reportId)) {
            setLoading(false);
            return;
        }
        try {
            if (!reportService.peek(reportId)) setLoading(true);
            setDetail(await reportService.getReport(reportId));
        } catch {
            setDetail(reportService.peek(reportId) ?? null);
        } finally {
            setLoading(false);
        }
    }, [reportId]);

    useEffect(() => {
        load();
    }, [load]);

    const togglePin = useCallback(async () => {
        if (!detail) return;
        setDetail({ ...detail, summary: { ...detail.summary, pinned: !detail.summary.pinned } });
        try {
            await reportService.togglePin(reportId);
        } catch {
            load();
        }
    }, [detail, reportId, load]);

    return { detail, loading, reload: load, togglePin };
}
