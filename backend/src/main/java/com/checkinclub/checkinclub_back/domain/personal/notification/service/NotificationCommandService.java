package com.checkinclub.checkinclub_back.domain.personal.notification.service;

import com.checkinclub.checkinclub_back.domain.personal.notification.entity.Notification;
import com.checkinclub.checkinclub_back.domain.personal.notification.enums.NotificationType;
import com.checkinclub.checkinclub_back.domain.personal.notification.repository.NotificationRepository;
import com.checkinclub.checkinclub_back.domain.personal.user.entity.User;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.checkinclub.checkinclub_back.infra.notification.NotificationService;

import java.time.LocalDate;

@Service
@RequiredArgsConstructor
@Transactional
@Slf4j
public class NotificationCommandService {

    /** 예약 체크인 알림은 하루 이만큼까지만 보낸다 (모닝 · 처방 시간대 · 정오 · 피트인 중 먼저 온 것) */
    public static final int DAILY_REMINDER_CAP = 3;

    private static final String HOME = "/main/MainScreen";

    private final NotificationRepository notificationRepository;
    private final NotificationService pushSender;

    public void notify(User recipient, NotificationType type, String title, String body, String deepLink) {
        notifyInApp(recipient, type, title, body, deepLink);
        if (recipient != null && recipient.getPushToken() != null) {
            pushSender.send(recipient.getPushToken(), title, body, deepLink == null ? "" : deepLink);
        }
    }

    public void notifyInApp(User recipient, NotificationType type, String title, String body, String deepLink) {
        if (recipient == null) {
            return;
        }

        notificationRepository.save(
                Notification.builder()
                        .user(recipient)
                        .type(type)
                        .title(title)
                        .body(body)
                        .deepLink(deepLink)
                        .build()
        );

    }

    /** 리포트 알림. 사용자가 꺼 두었으면 보내지 않고 false */
    public boolean notifyReport(User recipient, String title, String body, String deepLink) {
        if (recipient == null || !recipient.isNotifyReport()) {
            return false;
        }
        notify(recipient, NotificationType.AI_REPORT, title, body, deepLink);
        return true;
    }

    /** 예약 체크인 알림. 꺼 두었거나 오늘 이미 상한만큼 보냈으면 보내지 않고 false */
    public boolean remindCheckin(User recipient, String title, String body) {
        if (recipient == null || !recipient.isNotifyCheckin()) {
            return false;
        }
        long sentToday = notificationRepository.countByUserIdAndTypeAndCreatedAtGreaterThanEqual(
                recipient.getId(), NotificationType.CHECKIN_REMINDER, LocalDate.now().atStartOfDay());
        if (sentToday >= DAILY_REMINDER_CAP) {
            return false;
        }
        notify(recipient, NotificationType.CHECKIN_REMINDER, title, body, HOME);
        return true;
    }
}
