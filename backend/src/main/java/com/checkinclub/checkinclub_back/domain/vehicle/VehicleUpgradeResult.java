package com.checkinclub.checkinclub_back.domain.vehicle;

import lombok.AllArgsConstructor;
import lombok.Getter;

@Getter
@AllArgsConstructor
public class VehicleUpgradeResult {
    private final boolean isUpgraded;
    private final int vehicleLevel;
    private final String vehicleName;

    public static VehicleUpgradeResult upgraded(int level, String name) {
        return new VehicleUpgradeResult(true, level, name);
    }

    public static VehicleUpgradeResult notUpgraded(int level, String name) {
        return new VehicleUpgradeResult(false, level, name);
    }
}