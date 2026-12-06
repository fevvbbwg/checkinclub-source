import { useEffect, useSyncExternalStore } from 'react';
import apiClient from './api';

export type VehicleColorKey = 'CORAL' | 'BLUE' | 'BLACK' | 'SUNSET' | 'MINT' | 'PURPLE';

export interface VehicleStyle {
    /** null 이면 레벨의 기본 색 */
    color: VehicleColorKey | null;
    longestStreak: number;
    options: { key: VehicleColorKey; label: string; requiredStreak: number; unlocked: boolean }[];
}

/** 서버는 이름만 알고, 실제 색은 앱이 정한다 */
export const VEHICLE_COLORS: Record<VehicleColorKey, string> = {
    CORAL: '#FF6B5A',
    BLUE: '#4D8DFF',
    BLACK: '#2E2E38',
    SUNSET: '#FF8A3D',
    MINT: '#2BC9A0',
    PURPLE: '#8B6CFF',
};

// 내 차 색은 여러 화면의 Kart 가 같이 쓰므로 한 곳에 두고, 처음 쓸 때 한 번 불러온다
let current: VehicleColorKey | null = null;
let loaded = false;
let loading = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

const vehicleService = {
    getStyle: async (): Promise<VehicleStyle> => {
        const response = await apiClient.get('/users/vehicle-color');
        const style: VehicleStyle = response.data.data;
        current = style.color;
        loaded = true;
        emit();
        return style;
    },

    /** null 이면 기본 색으로 돌아간다 */
    setColor: async (color: VehicleColorKey | null): Promise<VehicleStyle> => {
        const response = await apiClient.put('/users/vehicle-color', { color: color ?? 'DEFAULT' });
        const style: VehicleStyle = response.data.data;
        current = style.color;
        loaded = true;
        emit();
        return style;
    },
};

/** 내 차 색(hex). 고르지 않았거나 아직 모르면 undefined → 레벨의 기본 색 */
export function useMyVehicleColor(enabled = true): string | undefined {
    const key = useSyncExternalStore(
        (l) => { listeners.add(l); return () => { listeners.delete(l); }; },
        () => current,
    );
    useEffect(() => {
        if (!enabled || loaded || loading) return;
        loading = true;
        vehicleService.getStyle().catch(() => {}).finally(() => { loading = false; });
    }, [enabled]);
    return key ? VEHICLE_COLORS[key] : undefined;
}

export default vehicleService;
