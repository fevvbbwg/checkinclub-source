package com.checkinclub.checkinclub_back.domain.vehicle;

import lombok.AllArgsConstructor;
import lombok.Getter;

@Getter
@AllArgsConstructor
public class VehicleUpgradedEvent {
    private Long userId;
    private int oldVehicleLevel;
    private int newVehicleLevel;
    private String newVehicleName;
}