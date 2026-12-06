package com.checkinclub.checkinclub_back.domain.vehicle;

import lombok.Getter;
import lombok.RequiredArgsConstructor;

@Getter
@RequiredArgsConstructor
public enum VehicleLevel {
    LEVEL_1(1, "낡은 장난감 카트", 0),
    LEVEL_2(2, "클래식 카트", 150),
    LEVEL_3(3, "스쿠터", 400),
    LEVEL_4(4, "소형 해치백", 800),
    LEVEL_5(5, "무난한 세단", 1400),
    LEVEL_6(6, "스포티한 쿠페", 2200),
    LEVEL_7(7, "오프로드 SUV", 3200),
    LEVEL_8(8, "최고급 스포츠카", 4500),
    LEVEL_9(9, "하이퍼카", 6000),
    LEVEL_10(10, "F1 머신", 8000);

    private final int level;
    private final String vehicleName;
    private final int requiredExp;

    public static final int MAX_LEVEL = 10;

    /** 다음 단계. 가장 높은 단계면 null */
    public VehicleLevel next() {
        VehicleLevel[] levels = values();
        return ordinal() + 1 < levels.length ? levels[ordinal() + 1] : null;
    }

    public static VehicleLevel getLevelByExp(Integer exp) {
        return getLevelByExp(exp == null ? 0 : exp.intValue());
    }

    public static VehicleLevel getLevelByExp(int exp) {
        VehicleLevel result = LEVEL_1;
        for (VehicleLevel vehicleLevel : values()) {
            if (exp >= vehicleLevel.requiredExp) {
                result = vehicleLevel;
            }
        }
        return result;
    }
}