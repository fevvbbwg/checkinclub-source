import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const TOKEN_KEY = 'token';
const LEGACY_TOKEN_KEY = 'userToken';

function getWebStorage(): any {
    return (globalThis as any).localStorage;
}

const getItem = async (key: string): Promise<string | null> => {
    const storage = Platform.OS === 'web' ? getWebStorage() : null;
    const get = (itemKey: string) => storage
        ? storage.getItem(itemKey)
        : SecureStore.getItemAsync(itemKey);

    const value = await get(key);
    if (key !== TOKEN_KEY || value) return value;

    const legacyToken = await get(LEGACY_TOKEN_KEY);
    if (!legacyToken) return null;

    if (storage) {
        storage.setItem(TOKEN_KEY, legacyToken);
        storage.removeItem(LEGACY_TOKEN_KEY);
    } else {
        await SecureStore.setItemAsync(TOKEN_KEY, legacyToken);
        await SecureStore.deleteItemAsync(LEGACY_TOKEN_KEY);
    }
    return legacyToken;
};

const setItem = async (key: string, value: string): Promise<void> => {
    const storage = Platform.OS === 'web' ? getWebStorage() : null;
    if (storage) {
        storage.setItem(key, value);
        if (key === TOKEN_KEY) storage.removeItem(LEGACY_TOKEN_KEY);
        return;
    }

    await SecureStore.setItemAsync(key, value);
    if (key === TOKEN_KEY) await SecureStore.deleteItemAsync(LEGACY_TOKEN_KEY);
};

const removeItem = async (key: string): Promise<void> => {
    const storage = Platform.OS === 'web' ? getWebStorage() : null;
    if (storage) {
        storage.removeItem(key);
        if (key === TOKEN_KEY) storage.removeItem(LEGACY_TOKEN_KEY);
        return;
    }

    await SecureStore.deleteItemAsync(key);
    if (key === TOKEN_KEY) await SecureStore.deleteItemAsync(LEGACY_TOKEN_KEY);
};

const tokenStorage = { getItem, setItem, removeItem };

export default tokenStorage;
