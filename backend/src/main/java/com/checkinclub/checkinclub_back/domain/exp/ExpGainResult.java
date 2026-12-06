package com.checkinclub.checkinclub_back.domain.exp;

import lombok.Builder;
import lombok.Getter;

@Getter
@Builder
public class ExpGainResult {
    private final int expGained;         // 이번에 획득한 EXP
    private final int totalExp;          // 누적 총 EXP
    private final ExpSource source;      // EXP 획득 출처
    private final boolean isVehicleUpgraded; // 차량 업그레이드 여부
    private final int newVehicleLevel;   // 변경된 차량 레벨
    private final String newVehicleName; // 변경된 차량 이름
}