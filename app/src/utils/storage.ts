import AsyncStorage from '@react-native-async-storage/async-storage';

const ONBOARDING_KEY = 'has_seen_onboarding';

export const storage = {
    async getHasSeenOnboarding(): Promise<boolean> {
        const value = await AsyncStorage.getItem(ONBOARDING_KEY);
        return value === 'true';
    },

    async setHasSeenOnboarding(): Promise<void> {
        await AsyncStorage.setItem(ONBOARDING_KEY, 'true');
    },

    async getItem(key: string): Promise<string | null> {
        return AsyncStorage.getItem(key);
    },

    async setItem(key: string, value: string): Promise<void> {
        await AsyncStorage.setItem(key, value);
    },

    async removeItem(key: string): Promise<void> {
        await AsyncStorage.removeItem(key);
    },
};
