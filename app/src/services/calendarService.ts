import apiClient from './api';
import { AgendaDay, CalendarSchedule, CalendarStatus, CalendarSummary, TodayPace } from '@/types/calendar';

const calendarService = {
    getStatus: async (): Promise<CalendarStatus> => {
        const response = await apiClient.get('/calendar/status');
        return response.data.data;
    },

    // allowWrites 면 읽기에 더해 앱 전용 캘린더에 일정을 쓸 권한까지 요청한다
    getConnectUrl: async (allowWrites: boolean): Promise<string> => {
        const response = await apiClient.get('/calendar/connect-url', { params: { allowWrites } });
        return response.data.data.authorizationUrl;
    },

    sync: async (): Promise<CalendarSummary> => {
        const response = await apiClient.post('/calendar/sync');
        return response.data.data;
    },

    disconnect: async (): Promise<void> => {
        await apiClient.delete('/calendar');
    },

    updateSettings: async (autoRegisterEnabled: boolean): Promise<CalendarStatus> => {
        const response = await apiClient.patch('/calendar/settings', { autoRegisterEnabled });
        return response.data.data;
    },

    getTodayPace: async (): Promise<TodayPace> => {
        const response = await apiClient.get('/calendar/today');
        return response.data.data;
    },

    getAgenda: async (from: string, days: number): Promise<AgendaDay[]> => {
        const response = await apiClient.get('/calendar/agenda', { params: { from, days } });
        return response.data.data;
    },

    getGoalSchedules: async (goalId: number): Promise<CalendarSchedule[]> => {
        const response = await apiClient.get(`/calendar/goals/${goalId}/schedules`);
        return response.data.data;
    },

    retryGoalSchedules: async (goalId: number): Promise<void> => {
        await apiClient.post(`/calendar/goals/${goalId}/retry`);
    },
};

export default calendarService;
