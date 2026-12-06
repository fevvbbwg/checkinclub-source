
export interface Stat {
    value: string;
    label: string;
}

export interface Crew {
    crewId: number;
    crewName: string;
    role: string;
    currentMembersCount: number;
    maxMembers: number;
    totalTeamDistance: number;
    progress: string;
    stats?: Stat[];
}

export interface ProfileResponse {
    userId: number;
    username: string;
    nickname: string;
    email: string;
    bio?: string;
    profileImageUrl: string | null;
    userHandle: string;
    vehicleLevel: number;
    vehicleName: string;
    totalDistance: number;
    currentStreak: number;
    longestStreak: number;
    energy: number;
    currentXp: number;
    maxXp: number;
    completedCheckinsCount: number;
    activeGoalsCount: number;
    completedGoalsCount: number;
    stats: Stat[];

    crews: Crew[];
    mostActiveCrew: Crew | null;
}


export interface FeedActivity {
    id?: number;
    [key: string]: any;
}
