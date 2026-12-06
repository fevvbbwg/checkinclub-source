import apiClient from './api';
import { ReportDetail, ReportSummary } from '@/types/report';

export type ReportTargetType = 'USER' | 'CHECKIN' | 'CREW' | 'GOAL';

export async function submitReport(targetType: ReportTargetType, targetId: number, reason: string) {
    const response = await apiClient.post('/api/user/reports', {
        targetType, targetId, reason: reason.trim(),
    });
    return response.data?.data ?? response.data;
}

export async function submitDataRequest(requestType: 'EXPORT' | 'DELETE', reason: string) {
    const response = await apiClient.post('/api/user/data-requests', { requestType, reason });
    return response.data?.data ?? response.data;
}

// AI 가 리포트를 쓰는 동안은 기본 타임아웃보다 오래 기다린다
const GENERATE_TIMEOUT = 60000;

const loaded = new Map<number, ReportDetail>();

const reportService = {
    getMyReports: async (): Promise<ReportSummary[]> => {
        const response = await apiClient.get('/reports');
        return response.data.data;
    },

    getUnreadCount: async (): Promise<number> => {
        const response = await apiClient.get('/reports/unread-count');
        return response.data.data;
    },

    getReport: async (reportId: number): Promise<ReportDetail> => {
        const response = await apiClient.get(`/reports/${reportId}`);
        loaded.set(reportId, response.data.data);
        return response.data.data;
    },

    /** 이미 받아 둔 리포트. 새로 요청하지 않는다 */
    peek: (reportId: number): ReportDetail | undefined => loaded.get(reportId),

    generateWeekly: async (scope: 'current' | 'last' = 'current'): Promise<ReportDetail> => {
        const response = await apiClient.post('/reports/weekly', null, {
            params: { scope },
            timeout: GENERATE_TIMEOUT,
        });
        return response.data.data;
    },

    generateCalendar: async (): Promise<ReportDetail> => {
        const response = await apiClient.post('/reports/calendar', null, { timeout: GENERATE_TIMEOUT });
        return response.data.data;
    },

    generateRace: async (goalId: number): Promise<ReportDetail> => {
        const response = await apiClient.post(`/reports/race/${goalId}`, null, { timeout: GENERATE_TIMEOUT });
        return response.data.data;
    },

    togglePin: async (reportId: number): Promise<ReportSummary> => {
        const response = await apiClient.patch(`/reports/${reportId}/pin`);
        return response.data.data;
    },

    deleteReport: async (reportId: number): Promise<void> => {
        await apiClient.delete(`/reports/${reportId}`);
    },
};

export default reportService;
