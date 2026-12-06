export type TabType = 'dashboard' | 'feed' | 'member' | 'analysis' | 'profile' | 'notice';

export type CrewStatus = 'RECRUITING' | 'WAITING_TO_START' | 'IN_PROGRESS' | 'COMPLETED';

export interface CourseAction {
    sequenceOrder: 1 | 2 | 3 | number;
    milestoneName: string;
    isCompleted: boolean;
    kind: 'EXECUTION' | 'MEASUREMENT';
}

export interface CrewMemberWithCourse {
    userId: number;
    nickname: string;
    profileImageUrl?: string | null;
    role: 'LEADER' | 'RACER';
    courseActions: CourseAction[];
}

export interface CrewInfo {
    title: string;
    description: string;
    rule: string;
    myName: string;
    myLevel: string;
    consecutiveDays: number;
}

export interface MemberProgressItem {
    id: number;
    name: string;
    progress: number;
    isMe: boolean;
}

export interface MyActionItem {
    id: number;
    title: string;
    desc: string;
}

export interface FeedItem {
    id: number;
    name: string;
    action: string;
    time: string;
    type: 'complete' | 'milestone' | 'proof';
}

export interface CheckInPhotoItem {
    id: number;
    imageUrl?: string;
}

export interface MyCrewDetailResponse {
    crewInfo: CrewInfo;
    memberProgress: MemberProgressItem[];
    myActions: MyActionItem[];
    feeds: FeedItem[];
    myCheckIns: CheckInPhotoItem[];
}