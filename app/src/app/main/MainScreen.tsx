import React, { useEffect, useState } from 'react';
import { useMain } from '@hooks/main/useMain';
import HomeV4View from '@components/ui/home4/HomeV4View';
import { View } from 'react-native';
import MainBottomNav from '@components/common/MainButtonNav';
import AppLoadingScreen from '@components/common/AppLoadingScreen';
import { router, useLocalSearchParams } from 'expo-router';
import tokenStorage from '@/types/tokenStorage';
import apiClient from '@services/api';
import { usePushToken } from '@hooks/notifications/usePushToken';
import { useNotificationNavigation } from '@hooks/notifications/useNotificationNavigation';

export default function MainScreen() {
    const { token } = useLocalSearchParams();
    const [isLoaded, setIsLoaded] = useState(false);
    usePushToken();
    useNotificationNavigation(isLoaded);

    useEffect(() => {
        let cancelled = false;
        void (async () => {
            try {
                if (token) await tokenStorage.setItem('token', Array.isArray(token) ? token[0] : token);
                const currentToken = await tokenStorage.getItem('token');
                if (!currentToken) {
                    if (!cancelled) router.replace('/login/LoginScreen');
                    return;
                }
                await apiClient.get('/profile/me');
                if (!cancelled) setIsLoaded(true);
            } catch (error: any) {
                const status = error?.response?.status;
                const message = error?.response?.data?.message || '';
                if (status === 401 || status === 403 || String(message).includes('사용자 정보를 찾을 수 없습니다')) {
                    await tokenStorage.removeItem('token');
                    if (!cancelled) router.replace('/login/LoginScreen');
                } else if (!cancelled) {
                    setIsLoaded(true);
                }
            }
        })();
        return () => { cancelled = true; };
    }, [token]);

    const mainLogic = useMain({ isLoaded });
    if (!isLoaded) return <AppLoadingScreen />;

    return (
        <View style={{ flex: 1 }}>
            <HomeV4View {...mainLogic} />
            <MainBottomNav currentTab="home" />
        </View>
    );
}
