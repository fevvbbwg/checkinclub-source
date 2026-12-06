import { useEffect, useState } from 'react';
import { Redirect } from 'expo-router';
import { storage } from '@utils/storage';
import tokenStorage from '@/types/tokenStorage';
import AppLoadingScreen from '@components/common/AppLoadingScreen';

type RouteTarget = '/onboarding' | '/login/LoginScreen' | '/main/MainScreen' | null;

export default function Index() {
    const [target, setTarget] = useState<RouteTarget>(null);
    // 카트가 깃발에 닿은 뒤에 넘어간다 — 갈 곳이 정해지기 전에는 깃발 앞에서 기다린다
    const [arrived, setArrived] = useState(false);

    useEffect(() => {
        let cancelled = false;
        void (async () => {
            try {
                const [token, hasSeenOnboarding] = await Promise.all([
                    tokenStorage.getItem('token'),
                    storage.getHasSeenOnboarding(),
                ]);
                if (!cancelled) setTarget(token
                    ? '/main/MainScreen'
                    : hasSeenOnboarding ? '/login/LoginScreen' : '/onboarding');
            } catch {
                if (!cancelled) setTarget('/login/LoginScreen');
            }
        })();
        return () => { cancelled = true; };
    }, []);

    if (target && arrived) return <Redirect href={target} />;
    return <AppLoadingScreen variant="splash" ready={!!target} onFinish={() => setArrived(true)} />;
}
