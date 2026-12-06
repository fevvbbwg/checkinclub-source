export interface VehicleLevelData {
    level: number;
    name: string;
    requiredExp: number;
}

export interface CheckInResponse {
    checkInId: number;
    message: string;
    expGained: number;
    totalExp: number;
    isVehicleUpgraded: boolean;
    newVehicleLevel: number;
    newVehicleName: string;
}