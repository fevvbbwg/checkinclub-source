import { useEffect } from 'react';
import * as Notifications from 'expo-notifications';
import { router, type Href } from 'expo-router';

// 같은 알림을 두 번 열지 않도록 처리한 알림 id 를 기억한다 (화면이 다시 그려져도 유지)
const handled = new Set<string>();

/**
 * 푸시 알림을 누르면 서버가 data.url 에 넣어 보낸 화면으로 간다 (예: /report/12, /main/MainScreen).
 * 앱이 꺼져 있다가 알림으로 켜진 경우도 마지막 응답으로 받아서 처리한다.
 * enabled: 로그인 확인이 끝난 뒤에만 이동한다.
 */
export function useNotificationNavigation(enabled: boolean) {
    const last = Notifications.useLastNotificationResponse();

    useEffect(() => {
        if (!enabled || !last) return;
        if (last.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;

        const id = last.notification.request.identifier;
        if (handled.has(id)) return;
        handled.add(id);

        const url = last.notification.request.content.data?.url;
        if (typeof url !== 'string' || !url.startsWith('/')) return;
        if (url === '/main/MainScreen') return; // 이미 홈이다

        router.navigate(url as Href);
    }, [enabled, last]);
}
