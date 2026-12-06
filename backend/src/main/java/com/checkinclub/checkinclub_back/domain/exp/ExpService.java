package com.checkinclub.checkinclub_back.domain.exp;

import com.checkinclub.checkinclub_back.domain.personal.user.entity.User;
import com.checkinclub.checkinclub_back.domain.vehicle.VehicleUpgradeResult;
import com.checkinclub.checkinclub_back.service.VehicleUpgradeService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class ExpService {

    private final VehicleUpgradeService vehicleUpgradeService;

    @Transactional
    public ExpGainResult gainExp(User user, int amount, ExpSource source) {
        // 1. 유저 경험치 증가
        user.addExp(amount);

        // 2. 차량 업그레이드 조건 검사 연동
        VehicleUpgradeResult vehicleResult = vehicleUpgradeService.checkAndUpgrade(user);

        // 3. 최종 결과 반환
        return ExpGainResult.builder()
                .expGained(amount)
                .totalExp(user.getExp())
                .source(source)
                .isVehicleUpgraded(vehicleResult.isUpgraded())
                .newVehicleLevel(vehicleResult.getVehicleLevel())
                .newVehicleName(vehicleResult.getVehicleName())
                .build();
    }
}