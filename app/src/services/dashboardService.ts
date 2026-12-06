import api from '@/services/api';
import { DashboardAnalysisResponse } from '../types/dashboard';
import apiClient from './api';

const dashboardService = {
    getDashboard: async (): Promise<DashboardAnalysisResponse> => {
        const response = await apiClient.get('/dashboard');
        return response.data.data;
    },
};

export default dashboardService;