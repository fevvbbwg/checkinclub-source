import { API_BASE_URL } from '@/services/api';
import apiClient from './api';

export interface TrackThemeOption {
    key: string;
    label: string;
    emoji?: string;
}

export interface CrewCreateRequest {
    name: string;
    description?: string;
    crewGoal: string;
    isPublic: boolean;
    crewType: string;
    maxMembers: number;
    recruitStartDate: string;
    recruitEndDate: string;
    startDate: string;
    endDate: string;
    coverImageUrl?: string;
    trackTheme?: string;
}

export interface CrewJoinRequest {
    survey: {
        lifestyle: string;
        availableTime: string;
        hardTime: string;
        experienceLevel: string;
        pastAttempt: string;
        motivation: string;
    };
}

export interface CrewJoinResponse {
    crewId: number;
    personalGoalId: number;
    crewStartDate: string;
    actions: Array<{
        actionId: number;
        title: string;
        nextCheckinDue: string;
    }>;
}

export interface CrewMyListResponse {
    crewId: number;
    crewName: string;
    progress: string;
    currentMembersCount: number;
    maxMembers: number;
    role: string;
    isLeader: boolean;
    status?: string;
    coverImageUrl?: string;
    startDate?: string;
    recruitEndDate?: string;
    crewType?: string;
    trackTheme?: string;
}

export interface MemberActionSummary {
    title: string;
    milestoneName: string;
    sequenceOrder: number;
    isCompleted: boolean;
    kind: 'EXECUTION' | 'MEASUREMENT';
}

export interface CrewMemberResponse {
    userId: number;
    username: string;
    nickname: string;
    profileImageUrl: string | null;
    role: 'LEADER' | 'RACER';
    joinedAt: string;
    courseActions: MemberActionSummary[];
}

export interface CrewNotice {
    noticeId: number;
    title: string;
    content: string;
    isPinned: boolean;
    authorId: number;
    authorNickname: string;
    createdAt: string;
    updatedAt: string;
}

const SERVER_BASE_URL = API_BASE_URL;

const crewService = {
    uploadCrewImage: async (photoUri: string): Promise<string> => {
        const formData = new FormData();

        formData.append('file', {
            uri: photoUri,
            name: `crew_cover_${Date.now()}.jpg`,
            type: 'image/jpeg',
        } as any);

        const response = await apiClient.post(
            '/files/crew-image',
            formData,
            {
                headers: {
                    'Content-Type': 'multipart/form-data',
                },
            }
        );

        const imagePath = response.data.data.imageUrl;

        if (imagePath.startsWith('http')) {
            return imagePath;
        }

        return `${SERVER_BASE_URL}${imagePath}`;
    },

    createCrew: async (data: CrewCreateRequest): Promise<any> => {
        const response = await apiClient.post('/crew', data);
        return response.data.data;
    },

    createInvite: async (crewId: number, data: any): Promise<any> => {
        const response = await apiClient.post(`/crew/${crewId}/invites`, data);
        return response.data.data;
    },

    joinByInvite: async (data: any): Promise<any> => {
        const response = await apiClient.post('/crew/join/invite', data);
        return response.data.data;
    },

    joinCrew: async (crewId: number, data: CrewJoinRequest): Promise<CrewJoinResponse> => {
        const response = await apiClient.post(`/crew/${crewId}/join`, data);
        return response.data.data;
    },

    leaveCrew: async (crewId: number): Promise<any> => {
        const response = await apiClient.post(`/crew/${crewId}/leave`);
        return response.data;
    },

    getMyCrews: async (): Promise<CrewMyListResponse[]> => {
        const response = await apiClient.get<CrewMyListResponse[]>('/query/crews/joined/me');
        return response.data;
    },

    getAllCrews: async (): Promise<CrewMyListResponse[]> => {
        const response = await apiClient.get<CrewMyListResponse[]>('/query/crews');
        return response.data;
    },

    getTrackThemes: async (): Promise<TrackThemeOption[]> => {
        const response = await apiClient.get('/query/crews/track-themes');
        const raw = response.data;
        if (Array.isArray(raw)) return raw;
        if (Array.isArray(raw?.data)) return raw.data;
        return [];
    },

    getCrewDetail: async (crewId: number): Promise<any> => {
        const response = await apiClient.get(`/query/crews/${crewId}`);
        return response.data?.data ?? response.data;
    },

    getCrewMembers: async (crewId: number): Promise<CrewMemberResponse[]> => {
        const response = await apiClient.get(`/query/crews/${crewId}/members`);
        return response.data;
    },

    kickMember: async (crewId: number, userId: number): Promise<any> => {
        const response = await apiClient.post(`/crew/${crewId}/kick/${userId}`);
        return response.data;
    },

    getCrewFeed: async (crewId: number): Promise<any[]> => {
        const response = await apiClient.get(`/checkins/feed/crew/${crewId}`);
        const raw = response.data;
        if (Array.isArray(raw)) return raw;
        if (Array.isArray(raw?.data)) return raw.data;
        return [];
    },

    likeCheckIn: async (checkInId: number): Promise<void> => {
        await apiClient.post(`/checkins/${checkInId}/likes`);
    },

    unlikeCheckIn: async (checkInId: number): Promise<void> => {
        await apiClient.delete(`/checkins/${checkInId}/likes`);
    },

    getCrewLeaderboard: async (crewId: number): Promise<any[]> => {
        const response = await apiClient.get(`/query/crews/${crewId}/leaderboard`);
        const raw = response.data;
        if (Array.isArray(raw)) return raw;
        if (Array.isArray(raw?.data)) return raw.data;
        return [];
    },

    getCrewMemberRace: async (crewId: number, userId: number): Promise<{ goalId: number }> => {
        const response = await apiClient.get(`/query/crews/${crewId}/members/${userId}/race`);
        return response.data;
    },


    getNotices: async (crewId: number): Promise<CrewNotice[]> => {
        const response = await apiClient.get(`/query/crews/${crewId}/notices`);
        const raw = response.data;
        if (Array.isArray(raw)) return raw;
        if (Array.isArray(raw?.data)) return raw.data;
        return [];
    },

    createNotice: async (crewId: number, body: { title: string; content: string; isPinned?: boolean }): Promise<CrewNotice> => {
        const response = await apiClient.post(`/crew/${crewId}/notices`, body);
        return response.data?.data ?? response.data;
    },

    updateNotice: async (crewId: number, noticeId: number, body: { title?: string; content?: string; isPinned?: boolean }): Promise<CrewNotice> => {
        const response = await apiClient.put(`/crew/${crewId}/notices/${noticeId}`, body);
        return response.data?.data ?? response.data;
    },

    deleteNotice: async (crewId: number, noticeId: number): Promise<void> => {
        await apiClient.delete(`/crew/${crewId}/notices/${noticeId}`);
    },

    // 이모지 반응 토글 (🔥, 💪 등)
    toggleReaction: async (checkInId: number, emoji: string): Promise<any> => {
        const response = await apiClient.post(`/checkins/${checkInId}/reactions`, { emoji });
        return response.data.data;
    },

    // 댓글 목록 조회
    getComments: async (checkInId: number): Promise<any[]> => {
        const response = await apiClient.get(`/checkins/${checkInId}/comments`);
        return response.data.data;
    },

    // 댓글 등록
    addComment: async (checkInId: number, content: string): Promise<any> => {
        const response = await apiClient.post(`/checkins/${checkInId}/comments`, { content });
        return response.data.data;
    },

    // 댓글 삭제
    deleteComment: async (commentId: number): Promise<void> => {
        await apiClient.delete(`/checkins/comments/${commentId}`);
    }
};

export default crewService;
