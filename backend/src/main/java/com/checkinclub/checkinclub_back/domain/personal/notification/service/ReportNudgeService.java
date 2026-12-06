package com.checkinclub.checkinclub_back.domain.personal.notification.service;

import com.checkinclub.checkinclub_back.domain.personal.checkin.entity.DailyCheckinTask;
import com.checkinclub.checkinclub_back.domain.personal.checkin.repository.DailyCheckinTaskRepository;
import com.checkinclub.checkinclub_back.domain.personal.report.entity.PersonalReport;
import com.checkinclub.checkinclub_back.domain.personal.report.entity.ReportContent;
import com.checkinclub.checkinclub_back.domain.personal.report.service.PersonalReportService;
import com.checkinclub.checkinclub_back.domain.personal.report.service.ReportNudge;
import com.checkinclub.checkinclub_back.domain.personal.user.entity.User;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.temporal.TemporalAdjusters;
import java.util.List;
import java.util.Optional;

/**
 * 리포트 분석을 한 사람에게 알림으로 보낸다. 스케줄러와 관리자 테스트 발송이 같이 쓴다.
 * 돌려주는 값은 보낸 문장 — 보낼 근거가 없거나 꺼 두었으면 비어 있다.
 */
@Service
@RequiredArgsConstructor
public class ReportNudgeService {

    private final DailyCheckinTaskRepository dailyCheckinTaskRepository;
    private final NotificationCommandService notificationCommandService;
    private final PersonalReportService reportService;

    /**
     * 내 시간대 처방 알림. hour 가 리포트의 알림 시각과 같을 때만 보낸다.
     * force: 시각 · 하루 상한을 무시한다 (관리자 테스트용). 남은 체크인이 없으면 force 여도 보내지 않는다.
     */
    public Optional<ReportNudge.Message> prescription(User user, LocalDate today, int hour, boolean force) {
        Optional<PersonalReport> report = reportService.latestCompletedWeekly(user.getId());
        if (report.isEmpty()) return Optional.empty();
        ReportContent content = report.get().getContent();
        Optional<Integer> slot = ReportNudge.reminderHour(content);
        if (slot.isEmpty() || (!force && slot.get() != hour)) return Optional.empty();

        List<DailyCheckinTask> tasks =
                dailyCheckinTaskRepository.findByUserIdAndTaskDateOrderByCreatedAtAsc(user.getId(), today);
        int left = (int) tasks.stream().filter(t -> !t.isCompleted()).count();
        if (left == 0) return Optional.empty();

        ReportNudge.Message msg = ReportNudge.prescription(content, today.getDayOfWeek(), left);
        boolean sent = force
                ? sendForced(user, msg)
                : notificationCommandService.remindCheckin(user, msg.title(), msg.body());
        return sent ? Optional.of(msg) : Optional.empty();
    }

    /** 월요일 주간 리포트 도착 */
    public Optional<ReportNudge.Message> weeklyArrived(User user) {
        Optional<PersonalReport> report = reportService.lastWeekReport(user.getId());
        if (report.isEmpty()) return Optional.empty();
        ReportNudge.Message msg = ReportNudge.weeklyArrived(report.get());
        return notificationCommandService.notifyReport(user, msg.title(), msg.body(), "/report/" + report.get().getId())
                ? Optional.of(msg) : Optional.empty();
    }

    /** 목요일 중간 점검 — 지난주 리포트와 이번 주 월요일 ~ today 를 비교한다 */
    public Optional<ReportNudge.Message> midweek(User user, LocalDate today) {
        Optional<PersonalReport> last = reportService.lastWeekReport(user.getId());
        if (last.isEmpty()) return Optional.empty();
        LocalDate monday = today.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
        List<DailyCheckinTask> tasks = dailyCheckinTaskRepository.findByUserIdAndTaskDateBetween(user.getId(), monday, today);
        if (tasks.isEmpty()) return Optional.empty();
        int done = (int) tasks.stream().filter(DailyCheckinTask::isCompleted).count();
        int daysLeft = DayOfWeek.SUNDAY.getValue() - today.getDayOfWeek().getValue();

        ReportNudge.Message msg = ReportNudge.midweek(last.get(), done, tasks.size(), daysLeft);
        return notificationCommandService.notifyReport(user, msg.title(), msg.body(), "/report/" + last.get().getId())
                ? Optional.of(msg) : Optional.empty();
    }

    /** 리포트가 정해 둔 내 알림 시각 (설정 화면 표시용) */
    public Optional<Slot> slotOf(Long userId) {
        return reportService.latestCompletedWeekly(userId)
                .flatMap(r -> ReportNudge.topBand(r.getContent())
                        .flatMap(b -> ReportNudge.reminderHour(r.getContent())
                                .map(h -> new Slot(h, b.label(), b.range()))));
    }

    public record Slot(int hour, String label, String range) {}

    private boolean sendForced(User user, ReportNudge.Message msg) {
        notificationCommandService.notify(user,
                com.checkinclub.checkinclub_back.domain.personal.notification.enums.NotificationType.CHECKIN_REMINDER,
                msg.title(), msg.body(), "/main/MainScreen");
        return true;
    }
}
