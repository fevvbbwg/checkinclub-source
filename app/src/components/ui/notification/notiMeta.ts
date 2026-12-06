import type React from 'react';
import type { Ionicons } from '@expo/vector-icons';
import { NotiCategory, NotiType } from '@/types/notification';
import { V4 } from '@/constants/v4';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

interface NotiVisual {
    icon: IconName;
    /** AI 감독관 · 반응처럼 '나를 향한' 알림만 빨강, 나머지는 회색 */
    tone: 'red' | 'gray';
    label: string;
    /** 왼쪽 네모 타일의 아이콘 색 · 바탕 색 — 기록 홈 바로가기와 같은 결 */
    color: string;
    tint: string;
}

export const NOTI_META: Record<NotiType, NotiVisual> = {
    AI_INTERVENTION: { icon: 'sparkles', tone: 'red', label: 'AI 감독관', color: V4.red, tint: 'rgba(245,38,74,0.12)' },
    AI_REPORT: { icon: 'document-text', tone: 'red', label: 'AI 리포트', color: V4.red, tint: 'rgba(245,38,74,0.12)' },
    CHECKIN_CREATED: { icon: 'checkmark-circle', tone: 'gray', label: '체크인', color: '#16A085', tint: 'rgba(22,160,133,0.14)' },
    CHECKIN_STATUS: { icon: 'notifications', tone: 'gray', label: '체크인', color: V4.red, tint: 'rgba(245,38,74,0.12)' },
    CHECKIN_REMINDER: { icon: 'alarm', tone: 'gray', label: '체크인 알림', color: V4.red, tint: 'rgba(245,38,74,0.12)' },
    CREW_ACTIVITY: { icon: 'people', tone: 'gray', label: '크루', color: '#6B7CFF', tint: 'rgba(107,124,255,0.14)' },
    COMMENT: { icon: 'chatbubble-ellipses', tone: 'gray', label: '댓글', color: '#4D8DFF', tint: 'rgba(77,141,255,0.14)' },
    REACTION: { icon: 'heart', tone: 'red', label: '좋아요', color: V4.rose, tint: 'rgba(255,79,139,0.14)' },
    SYSTEM: { icon: 'megaphone', tone: 'gray', label: '소식', color: '#B05CE0', tint: 'rgba(176,92,224,0.14)' },
};

const CATEGORY_OF: Record<NotiType, NotiCategory> = {
    AI_INTERVENTION: 'AI',
    AI_REPORT: 'AI',
    CHECKIN_CREATED: 'CHECKIN',
    CHECKIN_STATUS: 'CHECKIN',
    CHECKIN_REMINDER: 'CHECKIN',
    CREW_ACTIVITY: 'CREW',
    COMMENT: 'COMMENT',
    REACTION: 'LIKE',
    SYSTEM: 'ALL',
};

export function notiCategory(type: NotiType): NotiCategory {
    return CATEGORY_OF[type] ?? 'ALL';
}

export const NOTI_FILTERS: { key: NotiCategory; label: string }[] = [
    { key: 'ALL', label: '전체' },
    { key: 'AI', label: 'AI 리포트' },
    { key: 'CHECKIN', label: '체크인' },
    { key: 'CREW', label: '크루' },
    { key: 'COMMENT', label: '댓글' },
    { key: 'LIKE', label: '좋아요' },
];

/** 알림 화면의 칩 — 감독관 · 레이스(체크인) · 크루 · 소셜(댓글 · 좋아요) 네 갈래 */
export type NotiGroup = 'ALL' | 'AI' | 'RACE' | 'CREW' | 'SOCIAL';

const GROUP_OF: Record<NotiType, NotiGroup> = {
    AI_INTERVENTION: 'AI',
    AI_REPORT: 'AI',
    CHECKIN_CREATED: 'RACE',
    CHECKIN_STATUS: 'RACE',
    CHECKIN_REMINDER: 'RACE',
    CREW_ACTIVITY: 'CREW',
    COMMENT: 'SOCIAL',
    REACTION: 'SOCIAL',
    SYSTEM: 'ALL',
};

export const NOTI_GROUPS: { key: NotiGroup; label: string }[] = [
    { key: 'ALL', label: '전체' },
    { key: 'AI', label: 'AI 감독관' },
    { key: 'RACE', label: '레이스' },
    { key: 'CREW', label: '크루' },
    { key: 'SOCIAL', label: '소셜' },
];

export const inGroup = (type: NotiType, g: NotiGroup) => g === 'ALL' || (GROUP_OF[type] ?? 'ALL') === g;

export function timeAgo(iso: string): string {
    const d = new Date(iso).getTime();
    if (isNaN(d)) return '';
    const diff = Math.max(0, Date.now() - d);
    const min = Math.floor(diff / 60000);
    if (min < 1) return '방금';
    if (min < 60) return `${min}분 전`;
    const hr = Math.floor(min / 60);
    if (hr < 24) return `${hr}시간 전`;
    const day = Math.floor(hr / 24);
    if (day === 1) return '어제';
    if (day < 7) return `${day}일 전`;
    const dt = new Date(iso);
    return `${dt.getMonth() + 1}월 ${dt.getDate()}일`;
}

/** 아카이브의 날짜 — '11월 1일', 올해가 아니면 연도까지 */
export function dateLabel(iso: string): string {
    const dt = new Date(iso);
    if (isNaN(dt.getTime())) return '';
    const md = `${dt.getMonth() + 1}월 ${dt.getDate()}일`;
    return dt.getFullYear() === new Date().getFullYear() ? md : `${dt.getFullYear()}년 ${md}`;
}

export function dayBucket(iso: string): '오늘' | '이전 7일' | '지난 알림' {
    const d = new Date(iso).getTime();
    const diff = Date.now() - d;
    const day = diff / 86400000;
    if (day < 1) return '오늘';
    if (day < 7) return '이전 7일';
    return '지난 알림';
}
