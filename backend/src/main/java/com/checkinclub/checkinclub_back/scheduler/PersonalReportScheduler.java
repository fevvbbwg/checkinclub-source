package com.checkinclub.checkinclub_back.scheduler;

import com.checkinclub.checkinclub_back.domain.personal.goal.entity.Goal;
import com.checkinclub.checkinclub_back.domain.personal.notification.service.NotificationCommandService;
import com.checkinclub.checkinclub_back.domain.personal.report.entity.PersonalReport;
import com.checkinclub.checkinclub_back.domain.personal.report.service.PersonalReportService;
import com.checkinclub.checkinclub_back.domain.personal.report.service.ReportNudge;
import com.checkinclub.checkinclub_back.domain.personal.user.entity.User;
import com.checkinclub.checkinclub_back.domain.personal.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;

/**
 * 퍼스널 리포트 배치.
 * Groq 무료 티어는 분당 출력 토큰 1000개를 요청마다 max_tokens 만큼 먼저 차감하므로
 * AI 를 쓰는 리포트 사이에 1분 남짓 쉰다.
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class PersonalReportScheduler {

    private static final long AI_GAP_MS = 65_000;

    private final PersonalReportService reportService;
    private final UserRepository userRepository;
    private final NotificationCommandService notificationCommandService;

    // 월요일 06:00 — 09:00 주간 리포트 알림 전에 만들어 둔다
    @Scheduled(cron = "0 0 6 * * MON", zone = "Asia/Seoul")
    public void generateWeeklyReports() {
        List<User> users = userRepository.findAll();
        int made = 0;
        for (User user : users) {
            try {
                if (reportService.generateLastWeekIfMissing(user.getId())) {
                    made++;
                    pause();
                }
            } catch (Exception e) {
                log.warn("[리포트] 주간 리포트 생성 실패 userId={}: {}", user.getId(), e.getMessage());
            }
        }
        log.info("[리포트] 주간 리포트 {}건 생성", made);
    }

    // 00:30 — 00:00 메달 평가가 끝난 레이스에 완주 리포트를 붙인다
    @Scheduled(cron = "0 30 0 * * *", zone = "Asia/Seoul")
    public void generateRaceReports() {
        List<Goal> goals = reportService.findRaceReportTargets(LocalDate.now(ZoneId.of("Asia/Seoul")).minusDays(14));
        for (Goal goal : goals) {
            try {
                PersonalReport report = reportService.generateRaceForBatch(goal);
                notifyRace(report, goal);
                pause();
            } catch (Exception e) {
                log.warn("[리포트] 완주 리포트 생성 실패 goalId={}: {}", goal.getId(), e.getMessage());
            }
        }
        if (!goals.isEmpty()) log.info("[리포트] 완주 리포트 {}건 생성", goals.size());
    }

    private void notifyRace(PersonalReport report, Goal goal) {
        try {
            ReportNudge.Message msg = ReportNudge.raceArrived(report);
            // 배치는 트랜잭션 밖이라 goal.getUser() 프록시를 건드리지 않고 다시 읽는다
            userRepository.findById(goal.getUser().getId()).ifPresent(user ->
                    notificationCommandService.notifyReport(user, msg.title(), msg.body(), "/report/" + report.getId()));
        } catch (Exception e) {
            log.warn("[리포트] 완주 리포트 알림 실패 goalId={}: {}", goal.getId(), e.getMessage());
        }
    }

    private void pause() {
        try {
            Thread.sleep(AI_GAP_MS);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }
}
