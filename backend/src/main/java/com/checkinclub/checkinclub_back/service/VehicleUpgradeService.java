package com.checkinclub.checkinclub_back.service;

import com.checkinclub.checkinclub_back.domain.personal.user.entity.User;
import com.checkinclub.checkinclub_back.domain.vehicle.VehicleLevel;
import com.checkinclub.checkinclub_back.domain.vehicle.VehicleUpgradeResult;
import com.checkinclub.checkinclub_back.domain.vehicle.VehicleUpgradedEvent;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class VehicleUpgradeService {

    private final ApplicationEventPublisher eventPublisher;

    /**
     * 유저의 경험치를 바탕으로 레벨업 가능 여부를 체크하고 처리합니다.
     * @param user 업그레이드 대상 유저
     * @return VehicleUpgradeResult (업그레이드 여부 및 상세 정보)
     */
    @Transactional
    public VehicleUpgradeResult checkAndUpgrade(User user) {
        // 1. 현재 누적 exp를 기준으로 마스터 데이터에서 적정 레벨을 계산 [cite: 93, 94]
        VehicleLevel newLevel = VehicleLevel.getLevelByExp(user.getExp());

        int storedLevel = user.getVehicleLevel() == null ? 0 : user.getVehicleLevel();

        // 2. 저장된 레벨이 표보다 높거나 같으면 표에 맞추기만 하고 업그레이드로 치지 않는다
        if (newLevel.getLevel() <= storedLevel) {
            if (newLevel.getLevel() != storedLevel) {
                user.updateVehicleInfo(newLevel.getLevel(), newLevel.getVehicleName());
            }
            return VehicleUpgradeResult.notUpgraded(user.getVehicleLevel(), user.getVehicleName());
        }

        // 3. 레벨업 조건 충족 시: 기존 레벨 기록 후 유저 정보 업데이트
        int oldLevel = storedLevel;
        user.updateVehicleInfo(newLevel.getLevel(), newLevel.getVehicleName());

        // 4. 차량 업그레이드 이벤트 발행 (알림 시스템 등에서 구독 가능)
        eventPublisher.publishEvent(
                new VehicleUpgradedEvent(
                        user.getId(),
                        oldLevel,
                        newLevel.getLevel(),
                        newLevel.getVehicleName()
                )
        );

        // 5. 업그레이드된 정보 반환
        return VehicleUpgradeResult.upgraded(newLevel.getLevel(), newLevel.getVehicleName());
    }
}