package com.checkinclub.checkinclub_back.scheduler;

import com.checkinclub.checkinclub_back.domain.personal.checkin.entity.DailyCheckinTask;
import com.checkinclub.checkinclub_back.domain.personal.checkin.repository.DailyCheckinTaskRepository;
import com.checkinclub.checkinclub_back.domain.personal.notification.service.NotificationCommandService;
import com.checkinclub.checkinclub_back.domain.personal.notification.service.ReportNudgeService;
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

@Component
@RequiredArgsConstructor
@Slf4j
public class NotificationScheduler {

    private static final ZoneId KST = ZoneId.of("Asia/Seoul");

    private final UserRepository userRepository;
    private final DailyCheckinTaskRepository dailyCheckinTaskRepository;
    private final NotificationCommandService notificationCommandService;
    private final PersonalReportService reportService;
    private final ReportNudgeService nudges;

    /**
     * 12:00 체크인 현황.
     * 리포트가 '내 시간대'를 찾아 둔 사람은 그 시간에 처방 알림을 받으므로 건너뛴다 (ReportNudgeScheduler).
     */
    @Scheduled(cron = "0 0 12 * * *", zone = "Asia/Seoul")
    public void sendDailyCheckinStatus() {
        LocalDate today = LocalDate.now(KST);
        List<User> users = userRepository.findAll();

        for (User user : users) {
            try {
                boolean hasOwnSlot = reportService.latestCompletedWeekly(user.getId())
                        .flatMap(r -> ReportNudge.reminderHour(r.getContent()))
                        .isPresent();
                if (hasOwnSlot) {
                    continue;
                }

                List<DailyCheckinTask> tasks =
                        dailyCheckinTaskRepository.findByUserIdAndTaskDateOrderByCreatedAtAsc(user.getId(), today);
                if (tasks.isEmpty()) {
                    continue;
                }

                long total = tasks.size();
                long done = tasks.stream().filter(DailyCheckinTask::isCompleted).count();
                if (done >= total) {
                    continue;
                }

                long left = total - done;
                String body = String.format("오늘 %d/%d 완료! 남은 %d개를 마저 인증해볼까요?", done, total, left);
                notificationCommandService.remindCheckin(user, "오늘의 체크인 현황 🏁", body);
            } catch (Exception e) {
                log.warn("[알림] 체크인 현황 알림 실패 userId={}: {}", user.getId(), e.getMessage());
            }
        }
    }

    /** 월 09:00 — 06:00 에 만든 지난주 리포트의 AI 한 줄 요약을 보낸다. 리포트가 없는 사람에겐 보내지 않는다 */
    @Scheduled(cron = "0 0 9 * * MON", zone = "Asia/Seoul")
    public void sendWeeklyAiReport() {
        int sent = 0;
        for (User user : userRepository.findAll()) {
            try {
                if (nudges.weeklyArrived(user).isPresent()) sent++;
            } catch (Exception e) {
                log.warn("[알림] AI 리포트 알림 실패 userId={}: {}", user.getId(), e.getMessage());
            }
        }
        log.info("[알림] 주간 리포트 알림 {}명", sent);
    }
}
