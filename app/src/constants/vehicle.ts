import { VehicleLevelData } from '../types/vehicle';

export const VEHICLE_LEVELS: VehicleLevelData[] = [
    { level: 1, name: "낡은 장난감 카트", requiredExp: 0 },
    { level: 2, name: "클래식 카트", requiredExp: 150 },
    { level: 3, name: "스쿠터", requiredExp: 400 },
    { level: 4, name: "소형 해치백", requiredExp: 800 },
    { level: 5, name: "무난한 세단", requiredExp: 1400 },
    { level: 6, name: "스포티한 쿠페", requiredExp: 2200 },
    { level: 7, name: "오프로드 SUV", requiredExp: 3200 },
    { level: 8, name: "최고급 스포츠카", requiredExp: 4500 },
    { level: 9, name: "하이퍼카", requiredExp: 6000 },
    { level: 10, name: "F1 머신", requiredExp: 8000 },
];

// 레벨별 차량 아이콘 — pixelMaps.ts 의 도트맵 이름.
// 10단계를 네 등급으로 묶는다. <PixelIcon name={vehicleIcon(level)} /> 로 쓴다.
export const VEHICLE_ICONS: Record<number, string> = {
    1: 'carLv1', 2: 'carLv1',                 // 낡은 카트 · 클래식 카트
    3: 'carLv2', 4: 'carLv2', 5: 'carLv2',    // 스쿠터 · 해치백 · 세단
    6: 'carLv3', 7: 'carLv3', 8: 'carLv3',    // 쿠페 · SUV · 스포츠카
    9: 'carLv4', 10: 'carLv4',                // 하이퍼카 · F1
};

export function vehicleIcon(level?: number | null): string {
    if (!level) return 'carLv1';
    return VEHICLE_ICONS[Math.min(Math.max(level, 1), 10)] ?? 'carLv1';
}
