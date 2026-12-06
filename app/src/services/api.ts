import axios from 'axios';
import * as Device from 'expo-device';
import { Platform } from 'react-native';
import tokenStorage from '../types/tokenStorage';

export const API_BASE_URL = Platform.OS === 'web'
    ? (process.env.EXPO_PUBLIC_API_WEB_URL || (typeof (globalThis as any).location !== 'undefined'
        ? `${(globalThis as any).location.protocol}//${(globalThis as any).location.hostname}:8082`
        : 'http://localhost:8082'))
    : (!Device.isDevice && process.env.EXPO_PUBLIC_API_EMULATOR_URL
        ? process.env.EXPO_PUBLIC_API_EMULATOR_URL
        : process.env.EXPO_PUBLIC_API_URL || 'http://10.0.2.2:8082');
const API_TIMEOUT = parseInt(process.env.EXPO_PUBLIC_API_TIMEOUT || '15000', 10);

const apiClient = axios.create({
    baseURL: API_BASE_URL,
    timeout: API_TIMEOUT,
    headers: { 'Content-Type': 'application/json' },
});

apiClient.interceptors.request.use(
    async (config) => {
        const token = await tokenStorage.getItem('token');
        const isPublicUrl = ['/users/signup', '/users/login'].includes(config.url || '');

        if (token && !isPublicUrl) {
            config.headers.Authorization = `Bearer ${token}`;
        }

        return config;
    },
    (error) => Promise.reject(error)
);

apiClient.interceptors.response.use(
    (response) => response,
    async (error) => {
        console.log('[API Error Status]', error.response?.status);
        console.log('[API Error Data]', error.response?.data);

        if (error.response?.status === 401) {
            await tokenStorage.removeItem('token');
        }
        return Promise.reject(error);
    }
);

export default apiClient;
