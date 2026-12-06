package com.checkinclub.checkinclub_back.domain.ai.coach.retro;

import com.checkinclub.checkinclub_back.domain.ai.coach.entity.UserSituation;
import com.checkinclub.checkinclub_back.domain.ai.coach.enums.SituationType;
import com.checkinclub.checkinclub_back.domain.ai.coach.retro.RetroResponse.ChangeOption;
import com.checkinclub.checkinclub_back.domain.ai.coach.retro.RetroResponse.Line;
import com.checkinclub.checkinclub_back.domain.ai.coach.retro.RetroResponse.Result;
import com.checkinclub.checkinclub_back.domain.ai.coach.service.CoachContextService;
import com.checkinclub.checkinclub_back.domain.ai.memory.entity.UserMemory;
import com.checkinclub.checkinclub_back.domain.ai.memory.enums.MemoryKind;
import com.checkinclub.checkinclub_back.domain.ai.memory.enums.MemorySource;
import com.checkinclub.checkinclub_back.domain.ai.memory.enums.MemoryStatus;
import com.checkinclub.checkinclub_back.domain.ai.memory.repository.UserMemoryRepository;
import com.checkinclub.checkinclub_back.domain.personal.checkin.entity.DailyCheckinTask;
import com.checkinclub.checkinclub_back.domain.personal.checkin.enums.ActionTaskStatusType;
import com.checkinclub.checkinclub_back.domain.personal.checkin.repository.CheckInRepository;
import com.checkinclub.checkinclub_back.domain.personal.checkin.repository.DailyCheckinTaskRepository;
import com.checkinclub.checkinclub_back.global.exception.BusinessException;
import com.checkinclub.checkinclub_back.global.exception.ErrorCode;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.function.Predicate;
import java.util.stream.Collectors;

import static com.checkinclub.checkinclub_back.domain.ai.coach.Josa.eul;
import static com.checkinclub.checkinclub_back.domain.ai.coach.Josa.eun;

/**
 * 주간 회고. 세 가지를 묻고, 답은 다음 주 일요일까지 기억해 대화 · 브리핑의 근거로 쓴다.
 * '할 일 줄이기'를 고르면 다음 주에 바쁜 시기 모드를 켜서 먼저 할 일을 실제로 줄인다.
 */
@Service
@RequiredArgsConstructor
public class RetroService {

    private static final ZoneId SEOUL = ZoneId.of("Asia/Seoul");
    static final int OPTIONS_MAX = 3;

    /** 앱의 미완주 이유와 같은 문장 → 회고 문장에 넣을 꼴 */
    static final Map<String, String> REASONS = new LinkedHashMap<>();

    static {
        REASONS.put("시간이 부족했어요", "시간이 부족해서");
        REASONS.put("까먹었어요", "자꾸 잊어서");
        REASONS.put("너무 피곤했어요", "너무 피곤해서");
        REASONS.put("난이도가 너무 높았어요", "어려워서");
        REASONS.put("상황이 맞지 않았어요", "상황이 안 맞아서");
    }

    public enum Change { KEEP, REDUCE, MOVE }

    private final DailyCheckinTaskRepository taskRepository;
    private final CheckInRepository checkInRepository;
    private final UserMemoryRepository memoryRepository;
    private final CoachContextService coachContextService;

    record Week(LocalDate start, LocalDate end, LocalDate until) {}

    @Transactional(readOnly = true)
    public RetroResponse view(Long userId) {
        LocalDate today = LocalDate.now(SEOUL);
        Week w = week(today);
        List<DailyCheckinTask> tasks = taskRepository.findByUserIdAndTaskDateBetween(userId, w.start(), w.end());
        int checkins = checkInRepository.findByUserIdAndCheckinDateBetween(userId, w.start(), w.end()).size();
        int completed = (int) tasks.stream().filter(t -> t.getStatus() == ActionTaskStatusType.COMPLETED).count();
        Optional<UserMemory> done = existing(userId, w);
        return new RetroResponse(w.start(), w.end(), title(w.start()), checkins, completed, tasks.size(),
                top(tasks, t -> t.getStatus() == ActionTaskStatusType.COMPLETED),
                top(tasks, t -> missed(t, today)),
                List.copyOf(REASONS.keySet()),
                List.of(new ChangeOption(Change.REDUCE.name(), "할 일 줄이기", "다음 주엔 먼저 할 일을 2개까지로 줄여요"),
                        new ChangeOption(Change.MOVE.name(), "시간 옮기기", "버거운 할 일의 시간을 재설계에서 옮겨요"),
                        new ChangeOption(Change.KEEP.name(), "그대로 가기", "이번 주 리듬을 이어 가요")),
                done.isPresent(), done.map(RetroService::resultOf).orElse(null));
    }

    @Transactional
    public Result submit(Long userId, String best, String hard, String reason, String change) {
        LocalDate today = LocalDate.now(SEOUL);
        Week w = week(today);
        Change c = parse(change);
        String bestTitle = blankToNull(best);
        String hardTitle = blankToNull(hard);
        String why = reason == null ? null : REASONS.get(reason);
        if (c == Change.MOVE && hardTitle == null) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "시간을 옮길 할 일을 먼저 골라 주세요.");
        }

        List<Line> lines = new ArrayList<>();
        if (bestTitle != null) lines.add(new Line("KEEP", "유지", "'" + bestTitle + "' 그대로"));
        boolean situationAdded = false;
        switch (c) {
            case REDUCE -> {
                situationAdded = turnOnBusy(userId, w, today);
                lines.add(new Line("REDUCE", "줄이기", situationAdded
                        ? "다음 주 먼저 할 일 2개까지 · 바쁜 시기 모드"
                        : "상황 모드가 이미 켜져 있어 그대로 둘게요"));
            }
            case MOVE -> lines.add(new Line("MOVE", "옮기기", eul("'" + hardTitle + "'") + " 다른 시간으로 · 재설계에서 골라요"));
            case KEEP -> lines.add(new Line("KEEP", "유지", "이번 주 리듬 그대로"));
        }

        StringBuilder statement = new StringBuilder("주간 회고: ");
        if (bestTitle != null) statement.append(eun("'" + bestTitle + "'")).append(" 잘 됐고, ");
        if (hardTitle != null) {
            statement.append(eun("'" + hardTitle + "'")).append(" ").append(why == null ? "" : why + " ").append("버거웠어요. ");
        }
        statement.append(switch (c) {
            case REDUCE -> "다음 주엔 할 일을 줄이기로 했어요.";
            case MOVE -> "다음 주엔 '" + hardTitle + "' 시간을 옮겨 보기로 했어요.";
            case KEEP -> "다음 주도 그대로 가기로 했어요.";
        });

        // 같은 주에 다시 하면 앞의 회고를 바꾼다
        existing(userId, w).ifPresent(memoryRepository::delete);
        Map<String, Object> evidence = new HashMap<>();
        evidence.put("periodStart", w.start().toString());
        evidence.put("change", c.name());
        evidence.put("lines", lines.stream().map(l -> Map.of("key", l.key(), "label", l.label(), "text", l.text())).toList());
        evidence.put("situationAdded", situationAdded);
        if (bestTitle != null) evidence.put("best", bestTitle);
        if (hardTitle != null) evidence.put("hard", hardTitle);
        if (reason != null) evidence.put("reason", reason);
        UserMemory saved = memoryRepository.save(UserMemory.builder()
                .userId(userId)
                .kind(MemoryKind.RETRO)
                .statement(statement.toString().strip())
                .confidence(1.0)
                .source(MemorySource.USER_STATED)
                .lastSeen(today)
                .status(MemoryStatus.ACTIVE)
                .pinned(true)
                .validUntil(w.until())
                .evidence(evidence)
                .build());
        return new Result(saved.getId(), saved.getStatement(), lines, situationAdded);
    }

    /** 다음 주 월~일. 이미 그 기간에 상황 모드가 있거나 개수가 꽉 찼으면 켜지 않는다 */
    private boolean turnOnBusy(Long userId, Week w, LocalDate today) {
        LocalDate start = w.end().plusDays(1);
        LocalDate end = start.plusDays(6);
        List<UserSituation> open = coachContextService.findOpenSituations(userId, today);
        boolean covered = open.stream().anyMatch(s -> !s.getEndDate().isBefore(start) && !s.getStartDate().isAfter(end));
        if (covered || open.size() >= CoachContextService.SITUATION_MAX_OPEN) return false;
        coachContextService.addSituation(userId, SituationType.BUSY.name(), start, end, "주간 회고에서 줄이기로 했어요");
        return true;
    }

    private Optional<UserMemory> existing(Long userId, Week w) {
        return memoryRepository.findByUserIdAndSource(userId, MemorySource.USER_STATED).stream()
                .filter(m -> m.getKind() == MemoryKind.RETRO && m.getEvidence() != null
                        && w.start().toString().equals(String.valueOf(m.getEvidence().get("periodStart"))))
                .findFirst();
    }

    @SuppressWarnings("unchecked")
    private static Result resultOf(UserMemory m) {
        Object raw = m.getEvidence().get("lines");
        List<Line> lines = raw instanceof List<?> list
                ? list.stream().filter(Map.class::isInstance).map(o -> (Map<String, Object>) o)
                .map(l -> new Line(String.valueOf(l.get("key")), String.valueOf(l.get("label")), String.valueOf(l.get("text"))))
                .toList()
                : List.of();
        return new Result(m.getId(), m.getStatement(), lines, Boolean.TRUE.equals(m.getEvidence().get("situationAdded")));
    }

    /** 월요일엔 지난주를, 그 밖엔 이번 주 월요일부터 오늘까지를 돌아본다. 기억은 다음 주 일요일까지 */
    static Week week(LocalDate today) {
        LocalDate monday = today.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
        if (today.getDayOfWeek() == DayOfWeek.MONDAY) {
            LocalDate start = monday.minusWeeks(1);
            return new Week(start, start.plusDays(6), monday.plusDays(6));
        }
        return new Week(monday, monday.plusDays(6), monday.plusDays(13));
    }

    /** 그 주의 목요일이 속한 달로 n주차를 센다 (리포트와 같은 규칙) */
    static String title(LocalDate monday) {
        LocalDate thursday = monday.plusDays(3);
        return String.format("%d월 %d주", thursday.getMonthValue(), (thursday.getDayOfMonth() - 1) / 7 + 1);
    }

    private static List<String> top(List<DailyCheckinTask> tasks, Predicate<DailyCheckinTask> filter) {
        return tasks.stream().filter(filter)
                .collect(Collectors.groupingBy(DailyCheckinTask::getTitle, LinkedHashMap::new, Collectors.counting()))
                .entrySet().stream()
                .sorted(Map.Entry.<String, Long>comparingByValue().reversed())
                .limit(OPTIONS_MAX)
                .map(Map.Entry::getKey)
                .toList();
    }

    /** 지난 날의 PENDING 은 체크인하지 않고 지나간 것이다 */
    static boolean missed(DailyCheckinTask t, LocalDate today) {
        return t.getStatus() == ActionTaskStatusType.MISSED || t.getStatus() == ActionTaskStatusType.SKIPPED
                || (t.getStatus() == ActionTaskStatusType.PENDING && t.getTaskDate() != null && t.getTaskDate().isBefore(today));
    }

    private static Change parse(String change) {
        try {
            return Change.valueOf(change == null ? "" : change.trim().toUpperCase());
        } catch (IllegalArgumentException e) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "다음 주에 바꿀 것을 골라 주세요.");
        }
    }

    private static String blankToNull(String s) {
        if (s == null) return null;
        String t = s.replaceAll("[\\r\\n]+", " ").strip();
        return t.isEmpty() || t.length() > 100 ? null : t;
    }
}
