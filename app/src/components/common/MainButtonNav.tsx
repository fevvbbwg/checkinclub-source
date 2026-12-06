import React from 'react';
import BottomNav, { type NavTab } from '@components/v4/BottomNav';

/**
 * 기존 호출부 호환용 얇은 래퍼.
 * 실제 구현은 design v4 의 BottomNav 로 옮겼다.
 */
export default function MainBottomNav({ currentTab }: { currentTab: NavTab }) {
    return <BottomNav currentTab={currentTab} />;
}
