package com.checkinclub.checkinclub_back.domain.vehicle.event;

import com.checkinclub.checkinclub_back.domain.personal.user.repository.UserRepository;
import com.checkinclub.checkinclub_back.domain.personal.notification.repository.NotificationRepository;
import com.checkinclub.checkinclub_back.domain.personal.notification.entity.Notification;
import com.checkinclub.checkinclub_back.domain.personal.notification.enums.NotificationType;
import com.checkinclub.checkinclub_back.domain.vehicle.VehicleUpgradedEvent;
import com.checkinclub.checkinclub_back.infra.notification.NotificationService;
import lombok.RequiredArgsConstructor;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
@RequiredArgsConstructor
public class VehicleEventListener {

    private final NotificationService notificationService;
    private final UserRepository userRepository;
    private final NotificationRepository notificationRepository;

    @EventListener
    @Transactional
    public void handleVehicleUpgraded(VehicleUpgradedEvent event) {
        // 유저 정보 조회
        userRepository.findById(event.getUserId()).ifPresent(user -> {

            // 1. DB에 알림 내역 저장 (CHECKIN_CREATED 타입 사용)
            Notification notification = Notification.builder()
                    .user(user)
                    .type(NotificationType.CHECKIN_CREATED)
                    .title("차량 업그레이드!")
                    .body("축하합니다! " + event.getNewVehicleName() + "로 차량이 업그레이드되었습니다.")
                    .build();

            notificationRepository.save(notification);

            // 2. 실제 기기로 푸시 알림 발송
            notificationService.send(
                    user.getPushToken(),
                    "차량 업그레이드!",
                    "축하합니다! " + event.getNewVehicleName() + "로 차량이 업그레이드되었습니다.",
                    "/main"
            );
        });
    }
}