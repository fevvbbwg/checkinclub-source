import apiClient from './api';
import tokenStorage from '../types/tokenStorage';

export interface LoginRequest {
    username: string;
    password: string;
}

export interface SignupRequest {
    username: string;
    password: string;
    email: string;
    phone: string;
    nickname: string;
}

export interface FindIdRequest {
    userName: string;
    phone: string;
}

export interface PasswordResetCodeRequest {
    userId: string;
    phone: string;
}

export interface FindPasswordRequest {
    userId: string;
    phone: string;
    code: string;
    newPassword: string;
}

const authService = {
    login: async (data: LoginRequest): Promise<string> => {
        const response = await apiClient.post('/users/login', data);
        const token = response.data.accessToken;

        if (token) {
            await tokenStorage.setItem('token', token);
        }
        return token;
    },

    signup: async (data: SignupRequest): Promise<void> => {
        await apiClient.post('/users/signup', data);
    },

    logout: async (): Promise<void> => {
        try {
            await apiClient.post('/users/logout');
            console.log('서버 로그아웃 통신 성공');
        } catch (error) {
            console.log('서버 로그아웃 통신 실패 (무시 가능):', error);
        } finally {
            await tokenStorage.removeItem('token');
            console.log('로컬 토큰 삭제 완료');
        }
    },

    getToken: async (): Promise<string | null> => {
        return await tokenStorage.getItem('token');
    },

    isLoggedIn: async (): Promise<boolean> => {
        const token = await tokenStorage.getItem('token');
        return !!token;
    },

    findId: async (data: FindIdRequest): Promise<string> => {
        const response = await apiClient.post('/users/find-id', data);
        return response.data.data.username;
    },

    // 비밀번호 재설정 1단계: 가입 이메일로 인증번호 받기
    sendPasswordResetCode: async (data: PasswordResetCodeRequest): Promise<void> => {
        await apiClient.post('/users/reset-password/code', data);
    },

    resetPassword: async (data: FindPasswordRequest): Promise<boolean> => {
        const response = await apiClient.post('/users/reset-password', data);
        return response.data.data.resetCompleted;
    },
};

export default authService;
