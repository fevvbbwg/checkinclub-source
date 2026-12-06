import React from 'react';
import { useCheckInHistory } from '@hooks/checkin/useCheckInHistory';
import CheckInHistoryView from '@components/ui/checkin/CheckInHistoryView';

export default function CheckInHistoryScreen() {
    const historyLogic = useCheckInHistory();
    return <CheckInHistoryView {...historyLogic} />;
}