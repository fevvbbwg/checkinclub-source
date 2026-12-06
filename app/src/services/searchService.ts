import apiClient from './api';

export interface SearchItem {
    id: number;
    /** 할 일 · 체크인 · 리포트가 속한 목표 */
    goalId: number | null;
    title: string;
    sub: string;
}

export interface SearchResult {
    q: string;
    goals: SearchItem[];
    tasks: SearchItem[];
    checkins: SearchItem[];
    reports: SearchItem[];
    crews: SearchItem[];
}

const searchService = {
    search: async (q: string): Promise<SearchResult> => {
        const response = await apiClient.get('/search', { params: { q } });
        return response.data.data;
    },
};

export default searchService;
