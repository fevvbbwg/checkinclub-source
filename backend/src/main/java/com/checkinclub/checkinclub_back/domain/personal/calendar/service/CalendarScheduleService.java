package com.checkinclub.checkinclub_back.domain.personal.calendar.service;

import com.checkinclub.checkinclub_back.domain.personal.action.entity.Action;
import com.checkinclub.checkinclub_back.domain.personal.action.enums.ActionStatus;
import com.checkinclub.checkinclub_back.domain.personal.action.repository.ActionRepository;
import com.checkinclub.checkinclub_back.domain.personal.calendar.dto.CalendarScheduleResponse;
import com.checkinclub.checkinclub_back.domain.personal.calendar.entity.CalendarSchedule;
import com.checkinclub.checkinclub_back.domain.personal.calendar.enums.*;
import com.checkinclub.checkinclub_back.domain.personal.calendar.repository.CalendarScheduleRepository;
import com.checkinclub.checkinclub_back.domain.personal.checkin.repository.CheckInRepository;
import com.checkinclub.checkinclub_back.domain.personal.goal.entity.Goal;
import com.checkinclub.checkinclub_back.domain.personal.goal.enums.GoalStatus;
import com.checkinclub.checkinclub_back.domain.personal.goal.repository.GoalRepository;
import com.fasterxml.jackson.databind.JsonNode;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.*;
import org.springframework.data.domain.PageRequest;
import org.springframework.web.server.ResponseStatusException;
import java.time.*;
import java.util.*;

@Service
@RequiredArgsConstructor
@Transactional
public class CalendarScheduleService {
    private final CalendarScheduleRepository scheduleRepository;
    private final GoalRepository goalRepository;
    private final CalendarPersistenceService persistenceService;
    private final ActionRepository actionRepository;
    private final CheckInRepository checkInRepository;

    // 규칙으로 자리를 잡을 때의 기본 시작 시각과 한 번의 길이
    private static final LocalTime PREFERRED_START = LocalTime.of(19, 0);
    private static final Duration RULE_SLOT = Duration.ofMinutes(30);
    // 이 시각이 지나도록 체크인이 없으면 그날 일정은 놓친 것으로 본다
    public static final LocalTime MISSED_CUTOFF = LocalTime.of(23, 30);
    // 07:00~23:00 중 개인 일정이 이만큼 차면 바쁜 날 — 요약의 heavyDays 와 같은 8시간
    public static final long HEAVY_MINUTES = 8 * 60;
    private static final LocalTime DAY_START = LocalTime.of(7, 0);
    private static final LocalTime DAY_END = LocalTime.of(23, 0);

    public void requireOwner(Long goalId, Long userId) {
        if (!goalRepository.findById(goalId).orElseThrow(() -> error("목표를 찾을 수 없습니다."))
                .getUser().getId().equals(userId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "본인 목표만 변경할 수 있습니다.");
        }
    }

    public void captureSuggestions(Action action, JsonNode node) {
        Optional<CalendarCredentials> credentials = persistenceService.readCredentials(action.getUser().getId());
        JsonNode suggestions = node.path("calendarSchedule");
        if (!suggestions.isArray() || suggestions.isEmpty()) {
            // AI 가 시간을 비워 두면 마지막 동기화의 빈 시간에서 규칙으로 고른다
            List<CalendarSchedule> placed = credentials.map(c -> placeInFreeSlots(action, c)).orElse(List.of());
            if (!placed.isEmpty()) {
                scheduleRepository.saveAll(placed);
                return;
            }
            if (credentials.map(CalendarScheduleService::mustSchedule).orElse(false)) {
                throw error("AI가 실행 시간을 생성하지 못했습니다. 빈 시간을 확인하고 다시 설계해주세요.");
            }
            return;
        }
        if (suggestions.size() > 42) throw error("행동별 일정은 최대 42개입니다.");
        List<CalendarSchedule> pending = new ArrayList<>();
        for (JsonNode suggestion : suggestions) {
            Instant start;
            Instant end;
            try {
                start = OffsetDateTime.parse(suggestion.path("startsAt").asText()).toInstant();
                end = OffsetDateTime.parse(suggestion.path("endsAt").asText()).toInstant();
            } catch (DateTimeException e) { throw error("AI 일정의 시작·종료 시각 형식이 올바르지 않습니다."); }
            validatePeriod(start, end, action.getGoal());
            if (pending.stream().anyMatch(s -> overlaps(start, end, s.getStartsAt(), s.getEndsAt()))) {
                throw error("동일 행동의 실행 시간이 겹칩니다.");
            }
            pending.add(CalendarSchedule.builder().action(action).startsAt(start).endsAt(end)
                    .accountVersion(credentials.map(CalendarCredentials::accountVersion).orElse(null)).build());
        }
        scheduleRepository.saveAll(pending);
    }

    // 자동 등록을 켰어도 연결이 끊기거나 동기화가 실패한 상태면 빈 시간을 알 수 없으니 코스 설계를 막지 않는다
    static boolean mustSchedule(CalendarCredentials credentials) {
        return credentials.autoRegisterEnabled() && credentials.status() == CalendarConnectionStatus.ACTIVE;
    }

    private List<CalendarSchedule> placeInFreeSlots(Action action, CalendarCredentials credentials) {
        if (credentials.status() == CalendarConnectionStatus.REVOKED) return List.of();
        Map<String, Object> summary = persistenceService.readSummary(action.getUser().getId());
        if (!(summary.get("dateFreeSlots") instanceof Map<?, ?> slotsByDate)) return List.of();

        // 같은 코스의 행동끼리는 순서대로 30분씩 뒤로 밀어 기본 자리를 나눈다
        int order = action.getSequenceOrder() == null ? 1 : Math.max(1, action.getSequenceOrder());
        LocalTime anchor = PREFERRED_START.plus(RULE_SLOT.multipliedBy(order - 1));
        List<CalendarSchedule> siblings = scheduleRepository.findByActionGoalIdOrderByStartsAtAsc(action.getGoal().getId())
                .stream()
                .filter(s -> !s.getAction().getId().equals(action.getId())
                        && Objects.equals(s.getAction().getCandidateGroupId(), action.getCandidateGroupId()))
                .toList();

        List<CalendarSchedule> placed = new ArrayList<>();
        Map<String, Object> byDay = new TreeMap<>();
        slotsByDate.forEach((day, slots) -> byDay.put(String.valueOf(day), slots));
        byDay.forEach((day, slots) -> {
            LocalDate date;
            try { date = LocalDate.parse(day); } catch (DateTimeException e) { return; }
            // 바쁜 날엔 워밍업(첫 단계)만 자리를 잡는다
            if (order > 1 && isHeavyDay(action.getUser().getId(), date)) return;
            List<LocalTime[]> windows = parseWindows(slots);
            for (LocalTime time : startTimesNear(anchor)) {
                LocalTime finish = time.plus(RULE_SLOT);
                if (windows.stream().noneMatch(w -> !time.isBefore(w[0]) && !finish.isAfter(w[1]))) continue;
                Instant start = date.atTime(time).atZone(CalendarSummarizer.SEOUL).toInstant();
                Instant end = date.atTime(finish).atZone(CalendarSummarizer.SEOUL).toInstant();
                try { validatePeriod(start, end, action.getGoal()); } catch (ResponseStatusException e) { continue; }
                if (siblings.stream().anyMatch(s -> overlaps(start, end, s.getStartsAt(), s.getEndsAt()))
                        || !scheduleRepository.findOverlappingActive(credentials.userId(), start, end).isEmpty()) {
                    continue;
                }
                placed.add(CalendarSchedule.builder().action(action).startsAt(start).endsAt(end)
                        .accountVersion(credentials.accountVersion()).build());
                return;
            }
        });
        return placed;
    }

    // 기본 자리에서 가까운 순서로 30분 간격 후보 시각을 만든다 — 늦은 쪽을 먼저 본다
    private static List<LocalTime> startTimesNear(LocalTime anchor) {
        List<LocalTime> times = new ArrayList<>();
        for (LocalTime t = LocalTime.of(7, 0); !t.plus(RULE_SLOT).isAfter(LocalTime.of(23, 0)); t = t.plus(RULE_SLOT)) {
            times.add(t);
        }
        times.sort(Comparator.comparingLong((LocalTime t) -> Math.abs(Duration.between(anchor, t).toMinutes()))
                .thenComparing(t -> t.isBefore(anchor)));
        return times;
    }

    private static List<LocalTime[]> parseWindows(Object slots) {
        List<LocalTime[]> windows = new ArrayList<>();
        if (!(slots instanceof List<?> list)) return windows;
        for (Object slot : list) {
            String[] range = String.valueOf(slot).split("-");
            if (range.length != 2) continue;
            try {
                windows.add(new LocalTime[] { LocalTime.parse(range[0]), LocalTime.parse(range[1]) });
            } catch (DateTimeException ignored) { }
        }
        return windows;
    }

    public void discardCandidateSchedules(Long goalId) {
        List<CalendarSchedule> candidates = scheduleRepository.findByActionGoalIdOrderByStartsAtAsc(goalId).stream()
                .filter(s -> s.getAction().getStatus() == ActionStatus.CANDIDATE).toList();
        scheduleRepository.deleteAll(candidates);
        scheduleRepository.flush();
    }

    public void confirmGoal(Long goalId) {
        Goal goal = goalRepository.findById(goalId).orElseThrow(() -> error("목표를 찾을 수 없습니다."));
        List<CalendarSchedule> schedules = scheduleRepository.findByActionGoalIdOrderByStartsAtAsc(goalId);
        CalendarCredentials ownerConnection = persistenceService.readCredentials(goal.getUser().getId()).orElse(null);
        if (ownerConnection != null && mustSchedule(ownerConnection) && goal.getStatus() == GoalStatus.GOAL_ACTIVE) {
            for (Action action : actionRepository.findByGoalIdAndStatus(goalId, ActionStatus.ACTIVE)) {
                if (schedules.stream().noneMatch(s -> s.getAction().getId().equals(action.getId())
                        && s.getStartsAt().isAfter(Instant.now()))) {
                    throw error("실행 시간이 없는 행동이 있습니다. AI 코스를 다시 설계해주세요.");
                }
            }
        }
        for (CalendarSchedule schedule : schedules) {
            if (schedule.getAction().getStatus() == ActionStatus.CANDIDATE) continue;
            if (schedule.getAction().getStatus() != ActionStatus.ACTIVE) {
                if (schedule.getStatus() != CalendarScheduleStatus.CANCELLED) schedule.cancel();
                continue;
            }
            CalendarCredentials credentials = persistenceService.readCredentials(schedule.getAction().getUser().getId())
                    .orElse(null);
            if (credentials != null && credentials.autoRegisterEnabled() && credentials.writeGranted()
                    && credentials.status() != CalendarConnectionStatus.REVOKED
                    && goal.getStatus() == GoalStatus.GOAL_ACTIVE
                    && (schedule.getStatus() == CalendarScheduleStatus.DRAFT || !schedule.isDesiredPresent())) {
                List<CalendarSchedule> overlaps = scheduleRepository.findOverlappingActive(credentials.userId(),
                        schedule.getStartsAt(), schedule.getEndsAt());
                if (overlaps.stream().anyMatch(s -> !s.getId().equals(schedule.getId()))) {
                    throw error("확정한 행동 일정이 다른 행동 일정과 겹칩니다.");
                }
                schedule.queue(credentials.accountVersion());
            }
        }
    }

    public void cancelGoal(Long goalId) {
        scheduleRepository.findByActionGoalIdOrderByStartsAtAsc(goalId).forEach(CalendarSchedule::cancel);
    }

    // 일정이 꽉 찬 날(07:00~23:00 중 개인 일정 8시간 이상)인지 — 마지막 동기화 기준
    @Transactional(readOnly = true)
    public boolean isHeavyDay(Long userId, LocalDate date) {
        return busyMinutes(userId, date) >= HEAVY_MINUTES;
    }

    @Transactional(readOnly = true)
    public long busyMinutes(Long userId, LocalDate date) {
        return personalBusy(userId, date).stream().mapToLong(w -> Duration.between(w[0], w[1]).toMinutes()).sum();
    }

    /**
     * 그날의 개인 일정 구간. 동기화는 앱 캘린더도 함께 읽으므로, 빈 시간의 나머지에서
     * 우리가 넣은 실행 일정을 빼야 사람의 진짜 일정만 남는다.
     */
    @Transactional(readOnly = true)
    public List<LocalTime[]> personalBusy(Long userId, LocalDate date) {
        if (!(persistenceService.readSummary(userId).get("dateFreeSlots") instanceof Map<?, ?> slotsByDate)
                || !slotsByDate.containsKey(date.toString())) {
            return List.of();
        }
        List<LocalTime[]> busy = complement(parseWindows(slotsByDate.get(date.toString())));
        for (CalendarSchedule own : ownSchedules(userId, date)) {
            if (own.getStatus() != CalendarScheduleStatus.SYNCED) continue;
            busy = subtract(busy, toSeoulTime(own.getStartsAt()), toSeoulTime(own.getEndsAt()));
        }
        return busy;
    }

    @Transactional(readOnly = true)
    public List<AgendaDay> agenda(Long userId, LocalDate from, int days) {
        List<AgendaDay> out = new ArrayList<>();
        for (int i = 0; i < days; i++) {
            LocalDate date = from.plusDays(i);
            List<LocalTime[]> busy = personalBusy(userId, date);
            long minutes = busy.stream().mapToLong(w -> Duration.between(w[0], w[1]).toMinutes()).sum();
            List<AgendaItem> items = ownSchedules(userId, date).stream()
                    .map(s -> new AgendaItem(s.getAction().getId(), s.getAction().getTitle(),
                            toSeoulTime(s.getStartsAt()).toString(), toSeoulTime(s.getEndsAt()).toString(),
                            s.getStatus().name(), outcomeOf(s).name()))
                    .toList();
            out.add(new AgendaDay(date, busy.stream().map(w -> new TimeRange(w[0].toString(), w[1].toString())).toList(),
                    minutes, minutes >= HEAVY_MINUTES, items));
        }
        return out;
    }

    private List<CalendarSchedule> ownSchedules(Long userId, LocalDate date) {
        return scheduleRepository.findActiveForUserBetween(userId,
                date.atStartOfDay(CalendarSummarizer.SEOUL).toInstant(),
                date.plusDays(1).atStartOfDay(CalendarSummarizer.SEOUL).toInstant());
    }

    private static LocalTime toSeoulTime(Instant instant) {
        return instant.atZone(CalendarSummarizer.SEOUL).toLocalTime();
    }

    /** 07:00~23:00 안에서 주어진 구간들의 나머지 — 빈 시간 ↔ 바쁜 시간을 서로 바꾼다 */
    public static List<LocalTime[]> complement(List<LocalTime[]> free) {
        List<LocalTime[]> sorted = new ArrayList<>(free);
        sorted.sort(Comparator.comparing(w -> w[0]));
        List<LocalTime[]> busy = new ArrayList<>();
        LocalTime cursor = DAY_START;
        for (LocalTime[] w : sorted) {
            if (w[0].isAfter(cursor)) busy.add(new LocalTime[] { cursor, w[0] });
            if (w[1].isAfter(cursor)) cursor = w[1];
        }
        if (cursor.isBefore(DAY_END)) busy.add(new LocalTime[] { cursor, DAY_END });
        return busy;
    }

    private static List<LocalTime[]> subtract(List<LocalTime[]> ranges, LocalTime start, LocalTime end) {
        List<LocalTime[]> out = new ArrayList<>();
        for (LocalTime[] r : ranges) {
            if (!end.isAfter(r[0]) || !start.isBefore(r[1])) { out.add(r); continue; }
            if (start.isAfter(r[0])) out.add(new LocalTime[] { r[0], start });
            if (end.isBefore(r[1])) out.add(new LocalTime[] { end, r[1] });
        }
        return out;
    }

    public record TimeRange(String start, String end) {}
    public record AgendaItem(Long actionId, String title, String start, String end, String status, String outcome) {}
    public record AgendaDay(LocalDate date, List<TimeRange> busy, long busyMinutes, boolean heavy, List<AgendaItem> items) {}

    // 체크인하면 그날 캘린더 일정 제목에 결과를 붙이도록 다시 내보낸다
    public void markCheckedIn(Long actionId, LocalDate date) {
        scheduleRepository.findByActionId(actionId).stream()
                .filter(s -> s.isDesiredPresent() && s.getCalendarId() != null)
                .filter(s -> s.getStartsAt().atZone(CalendarSummarizer.SEOUL).toLocalDate().equals(date))
                .forEach(s -> s.queue(s.getAccountVersion()));
    }

    // 하루가 끝날 때 체크인 없이 지나간 일정을 '놓침'으로 다시 내보낸다
    public int markMissed(LocalDate date) {
        Instant start = date.atStartOfDay(CalendarSummarizer.SEOUL).toInstant();
        Instant end = date.plusDays(1).atStartOfDay(CalendarSummarizer.SEOUL).toInstant();
        List<CalendarSchedule> missed = scheduleRepository.findSyncedStartingBetween(start, end).stream()
                .filter(s -> s.getAction().getStatus() == ActionStatus.ACTIVE)
                .filter(s -> checkInRepository.findByActionIdAndUserIdAndCheckinDate(
                        s.getAction().getId(), s.getAction().getUser().getId(), date).isEmpty())
                .toList();
        missed.forEach(s -> s.queue(s.getAccountVersion()));
        return missed.size();
    }

    public void refreshAction(Long actionId) {
        scheduleRepository.findByActionId(actionId).stream()
                .filter(s -> s.isDesiredPresent() && s.getCalendarId() != null)
                .forEach(s -> s.queue(s.getAccountVersion()));
    }

    public List<CalendarScheduleResponse> list(Long goalId, Long userId) {
        requireOwner(goalId, userId);
        return scheduleRepository.findByActionGoalIdOrderByStartsAtAsc(goalId).stream()
                .map(CalendarScheduleResponse::from).toList();
    }

    public void retry(Long goalId, Long userId) {
        requireOwner(goalId, userId);
        CalendarCredentials credentials = persistenceService.readCredentials(userId)
                .orElseThrow(() -> error("Google 캘린더를 연결해주세요."));
        if (!credentials.autoRegisterEnabled() || !credentials.writeGranted()
                || credentials.status() == CalendarConnectionStatus.REVOKED) throw error("자동 등록 권한을 확인해주세요.");
        scheduleRepository.findByActionGoalIdOrderByStartsAtAsc(goalId).stream()
                .filter(s -> !s.isDesiredPresent() || (s.getAction().getStatus() == ActionStatus.ACTIVE
                        && s.getStartsAt().isAfter(Instant.now())))
                .filter(s -> s.getStatus() == CalendarScheduleStatus.FAILED || s.getStatus() == CalendarScheduleStatus.DRAFT)
                .filter(s -> s.getAccountVersion() == null || s.getAccountVersion().equals(credentials.accountVersion()))
                .forEach(s -> s.retry(credentials.accountVersion()));
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public boolean hasInternalConflict(ExportJob job) {
        return scheduleRepository.findOverlappingActive(job.userId(), job.start(), job.end()).stream()
                .anyMatch(s -> !s.getId().equals(job.id()));
    }

    public void rejectAutomaticFallback(Long userId) {
        if (persistenceService.readCredentials(userId).map(CalendarCredentials::autoRegisterEnabled).orElse(false)) {
            throw error("AI 일정 응답이 올바르지 않습니다. 오류 내용을 확인하고 코스를 다시 설계해주세요.");
        }
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public List<Long> readyIds() { return scheduleRepository.findReadyIds(Instant.now(), PageRequest.of(0, 50)); }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public Optional<ExportJob> claim(Long id) {
        CalendarSchedule schedule = scheduleRepository.findForUpdate(id).orElse(null);
        if (schedule == null || schedule.getStatus() == CalendarScheduleStatus.CANCELLED
                || schedule.getStatus() == CalendarScheduleStatus.DRAFT || schedule.getStatus() == CalendarScheduleStatus.SYNCED
                || (schedule.getLeaseUntil() != null && schedule.getLeaseUntil().isAfter(Instant.now()))
                || (schedule.getNextAttemptAt() != null && schedule.getNextAttemptAt().isAfter(Instant.now()))) return Optional.empty();
        Goal goal = schedule.getAction().getGoal();
        if (schedule.isDesiredPresent() && (schedule.getAction().getStatus() != ActionStatus.ACTIVE
                || goal.getStatus() != GoalStatus.GOAL_ACTIVE)) schedule.cancel();
        if (schedule.isDesiredPresent() && schedule.getCalendarId() == null
                && !schedule.getStartsAt().isAfter(Instant.now())) {
            schedule.abandon("실행 시작 시각이 지났습니다.");
            return Optional.empty();
        }
        schedule.claim();
        Outcome outcome = outcomeOf(schedule);
        return Optional.of(new ExportJob(schedule.getId(), schedule.getAction().getUser().getId(),
                schedule.getAccountVersion(), schedule.getCalendarId(), schedule.getEventId(),
                outcome.prefix + schedule.getAction().getTitle(), schedule.getStartsAt(), schedule.getEndsAt(),
                schedule.isDesiredPresent(), schedule.getRevision(), schedule.getLeaseToken(), outcome.colorId));
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void bindCalendar(ExportJob job, String calendarId) {
        scheduleRepository.findForUpdate(job.id()).filter(s -> job.leaseToken().equals(s.getLeaseToken()))
                .ifPresent(s -> s.bindCalendar(calendarId));
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void complete(ExportJob job, String calendarId, String failure, boolean abandon) {
        scheduleRepository.findForUpdate(job.id()).filter(s -> job.leaseToken().equals(s.getLeaseToken())).ifPresent(s -> {
            if (abandon && s.getRevision() == job.revision()) s.abandon(failure);
            else if (failure == null) s.succeeded(job.revision(), calendarId);
            else s.failed(job.revision(), failure);
        });
    }

    public static void validatePeriod(Instant start, Instant end, Goal goal) {
        ZonedDateTime localStart = start.atZone(CalendarSummarizer.SEOUL);
        ZonedDateTime localEnd = end.atZone(CalendarSummarizer.SEOUL);
        LocalDate today = LocalDate.now(CalendarSummarizer.SEOUL);
        if (!end.isAfter(start) || !start.isAfter(Instant.now())
                || !localStart.toLocalDate().equals(localEnd.toLocalDate())
                || localStart.toLocalTime().isBefore(LocalTime.of(7, 0))
                || localEnd.toLocalTime().isAfter(LocalTime.of(23, 0))
                || localStart.toLocalDate().isBefore(goal.getStartDate())
                || localEnd.toLocalDate().isAfter(goal.getTargetDate())
                || !localStart.toLocalDate().isBefore(today.plusDays(CalendarSummarizer.RANGE_DAYS))) {
            throw error("일정은 목표 기간과 향후 14일의 07:00~23:00 안에 배치해야 합니다.");
        }
    }
    private static boolean overlaps(Instant start, Instant end, Instant otherStart, Instant otherEnd) {
        return start.isBefore(otherEnd) && end.isAfter(otherStart);
    }
    private static ResponseStatusException error(String message) {
        return new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, message);
    }
    // 캘린더에 보이는 결과 — 완료는 초록(10), 놓침은 회색(8), 아직이면 기본색
    private enum Outcome {
        UPCOMING("", null), DONE("✅ ", "10"), MISSED("⏸ 놓침 · ", "8");
        final String prefix;
        final String colorId;
        Outcome(String prefix, String colorId) { this.prefix = prefix; this.colorId = colorId; }
    }

    private Outcome outcomeOf(CalendarSchedule schedule) {
        LocalDate date = schedule.getStartsAt().atZone(CalendarSummarizer.SEOUL).toLocalDate();
        boolean done = checkInRepository.findByActionIdAndUserIdAndCheckinDate(
                schedule.getAction().getId(), schedule.getAction().getUser().getId(), date).isPresent();
        if (done) return Outcome.DONE;
        return date.isBefore(LocalDate.now(CalendarSummarizer.SEOUL))
                || (date.equals(LocalDate.now(CalendarSummarizer.SEOUL)) && LocalTime.now(CalendarSummarizer.SEOUL).isAfter(MISSED_CUTOFF))
                ? Outcome.MISSED : Outcome.UPCOMING;
    }

    public record ExportJob(Long id, Long userId, String accountVersion, String calendarId,
            String eventId, String title, Instant start, Instant end, boolean desiredPresent,
            int revision, String leaseToken, String colorId) {}
}
