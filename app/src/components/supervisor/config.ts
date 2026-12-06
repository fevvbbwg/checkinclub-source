import type { ShapeKey } from './shapes';

export type Texture = 'fur' | 'jelly' | 'clay';
export type Face = 'eyes' | 'mouth';
export type Hat = 'none' | 'beanie' | 'party' | 'crown';
export type Glasses = 'none' | 'round' | 'shades';
export type Mood = 'idle' | 'happy' | 'sleepy' | 'cheer';

export interface SupervisorConfig {
    name: string;
    shape: ShapeKey;
    color: string;
    texture: Texture;
    face: Face;
    hat: Hat;
    glasses: Glasses;
    bowTie: boolean;
}

export const DEFAULT_SUPERVISOR: SupervisorConfig = {
    name: '체키',
    shape: 'round',
    color: '#FFB59E',
    texture: 'clay',
    face: 'eyes',
    hat: 'none',
    glasses: 'none',
    bowTie: false,
};

/**
 * 몸 색과 그늘색. 그늘을 검정으로 섞으면 파스텔이 전부 진흙색이 된다 —
 * 요즘 3D 토이처럼 그늘은 옆 색조로 넘어가게 짝을 지어 둔다.
 */
export const BODY_COLORS: { key: string; shade: string; label: string }[] = [
    { key: '#FBF6EE', shade: '#B9B2E6', label: '크림' },
    { key: '#FFB59E', shade: '#F2577A', label: '복숭아' },
    { key: '#FFD66B', shade: '#FF8A3D', label: '버터' },
    { key: '#86E3C3', shade: '#2BA8A8', label: '민트' },
    { key: '#8FCBFF', shade: '#6A6CF2', label: '하늘' },
    { key: '#BDA8FF', shade: '#6B4FD8', label: '라일락' },
    { key: '#FF9ECB', shade: '#D6428F', label: '버블검' },
    { key: '#FF4D5E', shade: '#B0124A', label: '레드' },
    { key: '#34343C', shade: '#14141A', label: '잉크' },
];

/**
 * 로그인 전 화면의 캐릭터들. 아직 '내 감독관'이 없으니 정해 둔 일반 레이서들이 나온다.
 * 꾸미기 기본값(복숭아 동글이)과 섞여도 한눈에 서로 다른 팀으로 보이게 모양 · 색을 갈라 둔다.
 */
export const RACERS: SupervisorConfig[] = [
    { ...DEFAULT_SUPERVISOR, name: '레드', shape: 'round', color: '#FFB59E', texture: 'clay', face: 'mouth' },
    { ...DEFAULT_SUPERVISOR, name: '블루', shape: 'cat', color: '#8FCBFF', texture: 'clay', face: 'eyes' },
    { ...DEFAULT_SUPERVISOR, name: '옐로', shape: 'bear', color: '#FFD66B', texture: 'clay', face: 'eyes' },
    { ...DEFAULT_SUPERVISOR, name: '퍼플', shape: 'bunny', color: '#BDA8FF', texture: 'clay', face: 'mouth' },
];

export function shadeOf(color: string) {
    return BODY_COLORS.find((c) => c.key.toLowerCase() === color.toLowerCase())?.shade ?? null;
}

/**
 * 꾸밈 아이템 해금 조건. 차량 레벨 또는 최장 연속 기록 중 하나라도 넘으면 열린다.
 * 둘 다 줄지 않는 값이라 한 번 열린 아이템은 다시 잠기지 않는다.
 * 조건이 없는 항목은 처음부터 열려 있다.
 */
export interface Unlock { level?: number; streak?: number }

export const HAT_UNLOCK: Record<Hat, Unlock | null> = {
    none: null,
    beanie: { level: 2 },
    party: { streak: 3 },
    crown: { level: 10, streak: 30 },
};

export const GLASSES_UNLOCK: Record<Glasses, Unlock | null> = {
    none: null,
    round: { level: 3 },
    shades: { streak: 7 },
};

export const BOWTIE_UNLOCK: Unlock = { level: 5 };

export function isUnlocked(u: Unlock | null | undefined, level: number, streak: number) {
    if (!u) return true;
    return (u.level != null && level >= u.level) || (u.streak != null && streak >= u.streak);
}

export function unlockLabel(u: Unlock | null | undefined) {
    if (!u) return '';
    const parts = [];
    if (u.level != null) parts.push(`LV ${u.level}`);
    if (u.streak != null) parts.push(`최장 ${u.streak}일`);
    return parts.join(' 또는 ');
}

/**
 * 기록 → 감독관 상태.
 * 연속 기록이 쌓일수록 털이 풍성해지고 볼이 붉어진다. 오늘 할 일을 다 끝내면 신이 나고,
 * 연속이 끊긴 채 오늘도 아직이면 꾸벅꾸벅 존다.
 */
export function moodFromRecord({
    streak,
    remaining,
    total,
}: { streak: number; remaining: number; total: number }): { mood: Mood; fluff: number; glow: number } {
    const fluff = Math.min(1, 0.25 + streak / 14);
    const glow = Math.min(1, streak / 10);
    if (total > 0 && remaining === 0) return { mood: 'happy', fluff, glow: Math.max(glow, 0.6) };
    if (streak === 0 && remaining > 0) return { mood: 'sleepy', fluff: 0.15, glow: 0 };
    return { mood: 'idle', fluff, glow };
}
