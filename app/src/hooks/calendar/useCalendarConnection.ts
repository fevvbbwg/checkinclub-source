import { useCallback, useState } from 'react';
import { Alert } from 'react-native';
import { useFocusEffect } from 'expo-router';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import calendarService from '@services/calendarService';
import { CalendarStatus } from '@/types/calendar';

type Busy = 'connect' | 'sync' | 'disconnect' | 'settings' | null;

const RESULT_MESSAGE: Record<string, string> = {
    connected_sync_failed: '연결은 됐지만 일정을 읽어오지 못했어요. 잠시 뒤 다시 동기화해 주세요.',
    oauth_denied: 'Google 권한 허용이 취소됐어요.',
    oauth_failed: 'Google 캘린더 연결에 실패했어요. 다시 시도해 주세요.',
};

const errorMessage = (error: any, fallback: string) => error?.response?.data?.message || fallback;

export function useCalendarConnection() {
    const [status, setStatus] = useState<CalendarStatus | null>(null);
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState<Busy>(null);

    const load = useCallback(async () => {
        try {
            setStatus(await calendarService.getStatus());
        } catch {
            setStatus(null);
        } finally {
            setLoading(false);
        }
    }, []);

    // 서버 스케줄러가 상태를 바꿀 수 있어 화면에 돌아올 때마다 다시 읽는다
    useFocusEffect(
        useCallback(() => {
            load();
        }, [load])
    );

    const connect = useCallback(async (allowWrites: boolean) => {
        try {
            setBusy('connect');
            const url = await calendarService.getConnectUrl(allowWrites);
            const result = await WebBrowser.openAuthSessionAsync(url, Linking.createURL('calendar'));
            // 서버가 앱으로 돌려보낸 주소의 result 로 결과를 알린다 — 창을 그냥 닫았으면 조용히 넘어간다
            if (result.type === 'success') {
                const code = Linking.parse(result.url).queryParams?.result;
                const message = typeof code === 'string' ? RESULT_MESSAGE[code] : undefined;
                if (message) Alert.alert('캘린더 연결', message);
            }
        } catch (error) {
            Alert.alert('캘린더 연결', errorMessage(error, 'Google 캘린더 연결 주소를 받지 못했어요.'));
        } finally {
            await load();
            setBusy(null);
        }
    }, [load]);

    const sync = useCallback(async () => {
        try {
            setBusy('sync');
            const summary = await calendarService.sync();
            await load();
            return summary;
        } catch (error) {
            Alert.alert('동기화', errorMessage(error, '캘린더를 동기화하지 못했어요.'));
            return null;
        } finally {
            setBusy(null);
        }
    }, [load]);

    const disconnect = useCallback(async () => {
        try {
            setBusy('disconnect');
            await calendarService.disconnect();
            await load();
        } catch (error) {
            Alert.alert('연결 해제', errorMessage(error, '연결을 해제하지 못했어요.'));
        } finally {
            setBusy(null);
        }
    }, [load]);

    const setAutoRegister = useCallback(async (enabled: boolean) => {
        if (!status) return;
        setStatus({ ...status, autoRegisterEnabled: enabled });
        try {
            setBusy('settings');
            setStatus(await calendarService.updateSettings(enabled));
        } catch (error) {
            Alert.alert('자동 등록', errorMessage(error, '설정을 바꾸지 못했어요.'));
            await load();
        } finally {
            setBusy(null);
        }
    }, [status, load]);

    return { status, loading, busy, reload: load, connect, sync, disconnect, setAutoRegister };
}
