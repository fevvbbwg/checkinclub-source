package com.checkinclub.checkinclub_back.domain.personal.report.service;

import com.checkinclub.checkinclub_back.domain.ai.brain.ContextBundle;
import com.checkinclub.checkinclub_back.domain.ai.coach.report.ReportBrain;
import com.checkinclub.checkinclub_back.domain.personal.goal.entity.Goal;
import com.checkinclub.checkinclub_back.domain.personal.goal.enums.GoalStatus;
import com.checkinclub.checkinclub_back.domain.personal.goal.repository.GoalRepository;
import com.checkinclub.checkinclub_back.domain.personal.report.dto.response.ReportDetailResponse;
import com.checkinclub.checkinclub_back.domain.personal.report.dto.response.ReportSummaryResponse;
import com.checkinclub.checkinclub_back.domain.personal.report.entity.PersonalReport;
import com.checkinclub.checkinclub_back.domain.personal.report.entity.ReportContent;
import com.checkinclub.checkinclub_back.domain.personal.report.enums.ReportType;
import com.checkinclub.checkinclub_back.domain.personal.report.repository.PersonalReportRepository;
import com.checkinclub.checkinclub_back.domain.personal.user.repository.UserRepository;
import com.checkinclub.checkinclub_back.global.exception.BusinessException;
import com.checkinclub.checkinclub_back.global.exception.ErrorCode;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.TemporalAdjusters;
import java.util.List;
import java.util.Optional;

/**
 * 퍼스널 리포트 — 주간 리포트와 완주 리포트를 만들고 보관한다.
 * 생성은 트랜잭션 밖에서 한다. AI 호출이 길어도 DB 커넥션을 붙잡지 않도록.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class PersonalReportService {

    private final PersonalReportRepository reportRepository;
    private final GoalRepository goalRepository;
    private final UserRepository userRepository;
    private final ReportAnalyzer analyzer;
    private final ReportAiWriter aiWriter;
    private final CalendarPlanAnalyzer calendarPlanAnalyzer;
    private final ReportBrain reportBrain;

    // ───────────────────────────── 조회 · 관리

    @Transactional(readOnly = true)
    public List<ReportSummaryResponse> getMyReports(Long userId) {
        return reportRepository.findAllByUser(userId).stream().map(ReportSummaryResponse::from).toList();
    }

    @Transactional(readOnly = true)
    public long countUnread(Long userId) {
        return reportRepository.countByUserIdAndReadFalse(userId);
    }

    @Transactional
    public ReportDetailResponse getReport(Long userId, Long reportId) {
        PersonalReport report = owned(userId, reportId);
        report.setRead(true);
        return detail(report);
    }

    private ReportDetailResponse detail(PersonalReport report) {
        return ReportDetailResponse.from(report, reportBrain.eventIdOf(report.getId()));
    }

    @Transactional
    public ReportSummaryResponse togglePin(Long userId, Long reportId) {
        PersonalReport report = owned(userId, reportId);
        report.setPinned(!report.isPinned());
        return ReportSummaryResponse.from(report);
    }

    @Transactional
    public void delete(Long userId, Long reportId) {
        reportRepository.delete(owned(userId, reportId));
    }

    private PersonalReport owned(Long userId, Long reportId) {
        PersonalReport report = reportRepository.findById(reportId)
                .orElseThrow(() -> new BusinessException(ErrorCode.INVALID_INPUT, "리포트를 찾을 수 없어요."));
        if (!report.getUser().getId().equals(userId)) {
            throw new BusinessException(ErrorCode.PERMISSION_DENIED);
        }
        return report;
    }

    // ───────────────────────────── 생성

    /** current: 이번 주 월요일 ~ 오늘(진행 중 리포트, 다시 받으면 덮어쓴다) / last: 지난주 월 ~ 일 */
    public ReportDetailResponse generateWeekly(Long userId, boolean current) {
        LocalDate today = LocalDate.now(ReportAnalyzer.KST);
        LocalDate monday = today.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
        LocalDate start = current ? monday : monday.minusWeeks(1);
        return detail(generateWeekly(userId, start));
    }

    PersonalReport generateWeekly(Long userId, LocalDate start) {
        LocalDate end = start.plusDays(6);
        ReportAnalyzer.Draft draft = analyzer.analyzeWeekly(userId, start, end);
        Composed composed = compose(userId, draft, weekTitle(start));
        ReportContent content = composed.content();

        PersonalReport report = reportRepository.findByUserIdAndTypeAndPeriodStart(userId, ReportType.WEEKLY, start)
                .orElseGet(() -> PersonalReport.builder()
                        .user(userRepository.getReferenceById(userId))
                        .type(ReportType.WEEKLY)
                        .periodStart(start)
                        .build());
        report.setPeriodEnd(end);
        report.setTitle(weekTitle(start));
        report.setRead(false);
        apply(report, content, content.stats().completionRate());
        PersonalReport saved = reportRepository.save(report);
        recordCall(userId, composed, saved.getId());
        return saved;
    }

    public ReportDetailResponse generateRace(Long userId, Long goalId) {
        Goal goal = goalRepository.findById(goalId)
                .orElseThrow(() -> new BusinessException(ErrorCode.GOAL_NOT_FOUND));
        if (!goal.getUser().getId().equals(userId)) {
            throw new BusinessException(ErrorCode.PERMISSION_DENIED);
        }
        if (goal.getStatus() != GoalStatus.COMPLETED && goal.getDaysRemaining() > 0) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "레이스가 끝나야 완주 리포트를 받을 수 있어요.");
        }
        // 레이스는 끝난 뒤 바뀌지 않으므로 한 번 쓴 리포트를 그대로 돌려준다
        return reportRepository.findByGoalIdAndType(goalId, ReportType.RACE)
                .map(this::detail)
                .orElseGet(() -> detail(generateRace(goal)));
    }

    PersonalReport generateRace(Goal goal) {
        Long userId = goal.getUser().getId();
        ReportAnalyzer.Draft draft = analyzer.analyzeRace(userId, goal.getId());
        Composed composed = compose(userId, draft, goal.getTitle() + " 완주 리포트");
        ReportContent content = composed.content();

        PersonalReport report = reportRepository.findByGoalIdAndType(goal.getId(), ReportType.RACE)
                .orElseGet(() -> PersonalReport.builder()
                        .user(goal.getUser())
                        .goal(goal)
                        .type(ReportType.RACE)
                        .build());
        report.setPeriodStart(goal.getStartDate());
        report.setPeriodEnd(goal.getTargetDate());
        report.setTitle(truncate(goal.getTitle(), 100) + " 완주 리포트");
        report.setRead(false);
        // 화면의 숫자와 리포트 본문의 숫자가 어긋나지 않도록 할 일 기준 달성률 하나로 보여준다
        apply(report, content, content.stats().completionRate());
        PersonalReport saved = reportRepository.save(report);
        recordCall(userId, composed, saved.getId());
        return saved;
    }

    /** 리포트 id 가 저장 뒤에 생기므로 호출 기록은 저장 뒤에 남긴다. AI 를 안 불렀으면 context 가 null */
    private record Composed(ReportContent content, String question, ContextBundle context, String raw, long latencyMs) {}

    /** 기록이 넉넉하면 두뇌 근거와 말투로 문장을 다시 쓰고, 아니면 규칙 문장 그대로 */
    private Composed compose(Long userId, ReportAnalyzer.Draft draft, String question) {
        if (!draft.content().enoughData()) return new Composed(draft.content(), question, null, null, 0);
        ContextBundle context = reportBrain.recall(userId, question);
        long started = System.currentTimeMillis();
        ReportAiWriter.Written written = aiWriter.write(draft, context, reportBrain.styleOf(userId));
        return new Composed(written.content(), question, context, written.raw(), System.currentTimeMillis() - started);
    }

    private void recordCall(Long userId, Composed composed, Long reportId) {
        if (composed.context() == null || composed.raw() == null) return;
        reportBrain.record(userId, composed.question(), composed.context(), composed.raw(), composed.latencyMs(), reportId);
    }

    /** 오늘부터 7일 — 같은 날 다시 받으면 덮어쓴다 */
    public ReportDetailResponse generateCalendarPlan(Long userId) {
        LocalDate start = LocalDate.now(ReportAnalyzer.KST);
        ReportAnalyzer.Draft draft = calendarPlanAnalyzer.analyze(userId, start, 7);
        ReportContent content = aiWriter.writePlan(draft);

        PersonalReport report = reportRepository.findByUserIdAndTypeAndPeriodStart(userId, ReportType.CALENDAR, start)
                .orElseGet(() -> PersonalReport.builder()
                        .user(userRepository.getReferenceById(userId))
                        .type(ReportType.CALENDAR)
                        .periodStart(start)
                        .build());
        report.setPeriodEnd(start.plusDays(6));
        report.setTitle(String.format("%d월 %d일부터 7일 캘린더 플랜", start.getMonthValue(), start.getDayOfMonth()));
        report.setRead(false);
        // 목록의 큰 숫자 자리엔 달성률 대신 평균 바쁨을 둔다
        apply(report, content, content.plan().busyPercent());
        return ReportDetailResponse.from(reportRepository.save(report));
    }

    private void apply(PersonalReport report, ReportContent content, int rate) {
        report.setContent(content);
        report.setPersonaName(content.enoughData() ? content.persona().name() : null);
        report.setHeadline(content.headline());
        report.setCompletionRate(rate);
    }

    // ───────────────────────────── 배치 (스케줄러용)

    /** 지난주 리포트를 아직 없는 사람에게만. 할 일이 하나도 없던 사람은 건너뛴다 */
    public boolean generateLastWeekIfMissing(Long userId) {
        LocalDate start = lastMonday();
        // 그 주가 끝나기 전에 직접 받아 둔 '진행 중' 리포트는 한 주를 다 보지 못했으니 다시 쓴다.
        // 다시 받아도 행은 그대로라 createdAt 은 처음 만든 때로 남는다
        LocalDateTime weekOver = start.plusWeeks(1).atStartOfDay();
        boolean complete = reportRepository.findByUserIdAndTypeAndPeriodStart(userId, ReportType.WEEKLY, start)
                .filter(r -> r.getCreatedAt() == null || !r.getCreatedAt().isBefore(weekOver))
                .isPresent();
        if (complete) {
            return false;
        }
        PersonalReport report = generateWeekly(userId, start);
        if (report.getContent().stats().totalTasks() == 0) {
            reportRepository.delete(report);
            return false;
        }
        return true;
    }

    public List<Goal> findRaceReportTargets(LocalDate from) {
        return goalRepository.findEvaluatedSince(from).stream()
                .filter(g -> !reportRepository.existsByGoalIdAndType(g.getId(), ReportType.RACE))
                .toList();
    }

    public PersonalReport generateRaceForBatch(Goal goal) {
        return generateRace(goal);
    }

    // ───────────────────────────── 알림용 조회

    /** 지난주(월~일) 리포트 */
    @Transactional(readOnly = true)
    public Optional<PersonalReport> lastWeekReport(Long userId) {
        return reportRepository.findByUserIdAndTypeAndPeriodStart(userId, ReportType.WEEKLY, lastMonday());
    }

    /**
     * 알림의 근거로 쓸 가장 최근의 '끝난 주' 리포트. 지난주 것이 없으면 그 전주 것까지 본다.
     * 이번 주 진행 중 리포트는 며칠치뿐이라 쓰지 않는다.
     */
    @Transactional(readOnly = true)
    public Optional<PersonalReport> latestCompletedWeekly(Long userId) {
        LocalDate last = lastMonday();
        return reportRepository.findFirstByUserIdAndTypeAndPeriodStartBetweenOrderByPeriodStartDesc(
                userId, ReportType.WEEKLY, last.minusWeeks(1), last);
    }

    private static LocalDate lastMonday() {
        return LocalDate.now(ReportAnalyzer.KST)
                .with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY)).minusWeeks(1);
    }

    // ───────────────────────────── 이름

    /** 그 주의 목요일이 속한 달을 기준으로 n주차를 센다 (ISO 주 규칙) */
    static String weekTitle(LocalDate monday) {
        LocalDate thursday = monday.plusDays(3);
        int week = (thursday.getDayOfMonth() - 1) / 7 + 1;
        return String.format("%d월 %d주차 리포트", thursday.getMonthValue(), week);
    }

    private static String truncate(String s, int max) {
        return s == null ? "" : s.length() <= max ? s : s.substring(0, max);
    }
}
