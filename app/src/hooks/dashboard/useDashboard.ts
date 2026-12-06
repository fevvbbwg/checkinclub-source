import { useCallback, useEffect, useState } from 'react';
import { Alert } from 'react-native';
import dashboardService from '../../services/dashboardService';
import { DashboardAnalysisResponse } from '../../types/dashboard';

export const useDashboard = () => {
    const [dashboard, setDashboard] = useState<DashboardAnalysisResponse | null>(null);
    const [loading, setLoading] = useState(false);

    const fetchDashboard = useCallback(async () => {
        setLoading(true);
        try {
            const data = await dashboardService.getDashboard();
            console.log('dashboard data', data);
            setDashboard(data);
        } catch (error: any) {
            const msg =
                error?.response?.data?.message || '대시보드 데이터를 불러오는 중 오류가 발생했어요.';
            Alert.alert('오류', msg);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchDashboard();
    }, [fetchDashboard]);

    return {
        dashboard,
        loading,
        refetch: fetchDashboard,
    };
};