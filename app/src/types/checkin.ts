export interface CreateCheckInRequest {
    taskId: number;
    note?: string;
    valueReported?: number;
    proofImageUrl?: string;
}

export interface CreateCheckInResponse {
    checkInId: number;
    taskId: number;
    status: string;
    note?: string;
    valueReported?: number;
    proofImageUrl?: string;
    checkinTime?: string;
}

