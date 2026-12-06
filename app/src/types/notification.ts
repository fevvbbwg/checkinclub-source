export type NotiType =
    | 'AI_INTERVENTION'
    | 'AI_REPORT'
    | 'CHECKIN_CREATED'
    | 'CHECKIN_STATUS'
    | 'CHECKIN_REMINDER'
    | 'CREW_ACTIVITY'
    | 'COMMENT'
    | 'REACTION'
    | 'SYSTEM';

export type NotiCategory = 'ALL' | 'AI' | 'CHECKIN' | 'CREW' | 'COMMENT' | 'LIKE';

export interface AppNotification {
    id: number;
    type: NotiType;
    title: string;
    body: string;
    createdAt: string;
    read: boolean;
    link?: string;
}
