import React from 'react';
import { useCheckInFeed } from '@hooks/checkin/useCheckInFeed';
import CheckInFeedView from '@components/ui/checkin/CheckInFeedView';

export default function CheckInFeedScreen() {
    const feedLogic = useCheckInFeed();
    return <CheckInFeedView {...feedLogic} />;
}