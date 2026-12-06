package com.checkinclub.checkinclub_back.scheduler;

import com.checkinclub.checkinclub_back.domain.personal.notification.service.ReportNudgeService;
import com.checkinclub.checkinclub_back.domain.personal.user.entity.User;
import com.checkinclub.checkinclub_back.domain.personal.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;

/**
 * 리포트 분석을 알림으로 잇는다.
 * - 매시 정각(07–21시): 리포트가 찾은 '가장 잘 되는 시간대'에 남은 체크인을 알린다
 * - 목 20:00: 지난주 리포트와 이번 주 지금까지를 비교한 중간 점검
 * 문장은 리포트에 AI 가 이미 써 둔 것(처방 · 미션 · 요일)으로 만든다. 알림마다 AI 를 부르지 않는다.
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class ReportNudgeScheduler {

    private static final ZoneId KST = ZoneId.of("Asia/Seoul");

    private final UserRepository userRepository;
    private final ReportNudgeService nudges;

    @Scheduled(cron = "0 0 7-21 * * *", zone = "Asia/Seoul")
    public void prescriptionReminder() {
        LocalDateTime now = LocalDateTime.now(KST);
        int sent = 0;
        for (User user : userRepository.findAll()) {
            try {
                if (nudges.prescription(user, now.toLocalDate(), now.getHour(), false).isPresent()) sent++;
            } catch (Exception e) {
                log.warn("[알림] 처방 시간대 알림 실패 userId={}: {}", user.getId(), e.getMessage());
            }
        }
        if (sent > 0) log.info("[알림] {}시 처방 시간대 알림 {}명", now.getHour(), sent);
    }

    @Scheduled(cron = "0 0 20 * * THU", zone = "Asia/Seoul")
    public void midweekCheckup() {
        LocalDate today = LocalDate.now(KST);
        int sent = 0;
        for (User user : userRepository.findAll()) {
            try {
                if (nudges.midweek(user, today).isPresent()) sent++;
            } catch (Exception e) {
                log.warn("[알림] 중간 점검 알림 실패 userId={}: {}", user.getId(), e.getMessage());
            }
        }
        log.info("[알림] 주중 점검 알림 {}명", sent);
    }
}
