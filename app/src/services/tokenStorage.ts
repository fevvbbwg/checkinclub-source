let tokenCache: string | null = null;

const tokenStorage = {
    async getItem(key: string): Promise<string | null> {
        if (key !== 'token') return null;
        return tokenCache;
    },

    async setItem(key: string, value: string): Promise<void> {
        if (key === 'token') tokenCache = value;
    },

    async removeItem(key: string): Promise<void> {
        if (key === 'token') tokenCache = null;
    },
};

export default tokenStorage;
