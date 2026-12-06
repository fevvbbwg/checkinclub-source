import { DashboardResponse } from '../types/goal';
import apiClient from './api';

let last: DashboardResponse | null = null;

const homeService = {

    getDashboard: async (): Promise<DashboardResponse> => {
        const response = await apiClient.get('/home');
        console.log(response.data.data);
        last = response.data.data;
        return response.data.data;
    },

    /** 마지막으로 받은 홈 데이터. 새로 요청하지 않는다 */
    peek: () => last,
};

export default homeService;