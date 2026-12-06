import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import apiClient from '@services/api';
import tokenStorage from '@/types/tokenStorage';

Notifications.setNotificationHandler({
    handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
    }),
});

let registrationInFlight: Promise<string | null> | null = null;
let registeredToken: string | null = null;

async function registerPushToken(): Promise<string | null> {
    if (Platform.OS === 'web') return null;
    if (registeredToken) return registeredToken;

    const projectId =
        Constants.expoConfig?.extra?.eas?.projectId ??
        Constants.easConfig?.projectId ??
        process.env.EXPO_PUBLIC_EAS_PROJECT_ID;

    // Expo must associate this app build with an EAS project before it can issue a token.
    if (!projectId) {
        console.warn('[PushToken] EAS project ID is missing; token registration skipped.');
        return null;
    }

    const authToken = await tokenStorage.getItem('token');
    if (!authToken) return null;

    if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync('default', {
            name: 'CheckInClub 알림',
            importance: Notifications.AndroidImportance.MAX,
            vibrationPattern: [0, 250, 250, 250],
            sound: 'default',
        });
    }

    const current = await Notifications.getPermissionsAsync();
    const permission = current.granted
        ? current
        : await Notifications.requestPermissionsAsync();
    if (!permission.granted) {
        console.info('[PushToken] Notification permission was not granted.');
        return null;
    }

    const pushToken = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
    await apiClient.post('/users/me/push-token', { pushToken });
    registeredToken = pushToken;
    console.info('[PushToken] Expo push token registered with the backend.');
    return pushToken;
}

export function usePushToken() {
    const [expoPushToken, setExpoPushToken] = useState<string | null>(registeredToken);

    useEffect(() => {
        if (!registrationInFlight) {
            registrationInFlight = registerPushToken().finally(() => {
                registrationInFlight = null;
            });
        }

        let cancelled = false;
        void registrationInFlight
            .then((token) => { if (!cancelled) setExpoPushToken(token); })
            .catch((error) => {
                console.warn('[PushToken] Registration failed:', error?.message ?? error);
            });

        return () => { cancelled = true; };
    }, []);

    return { expoPushToken, notification: null };
}
