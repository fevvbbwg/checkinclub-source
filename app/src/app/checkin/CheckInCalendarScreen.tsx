import React from 'react';
import { useCheckInHistory } from '@hooks/checkin/useCheckInHistory';
import CheckInHistoryView from '@components/ui/checkin/CheckInHistoryView';

/** 캘린더는 체크인 기록의 한 탭이다 — 바로가기로 들어와도 같은 화면에서 캘린더 탭으로 연다 */
export default function CheckInCalendarScreen() {
    const historyLogic = useCheckInHistory();
    return <CheckInHistoryView {...historyLogic} initialTab="calendar" />;
}
