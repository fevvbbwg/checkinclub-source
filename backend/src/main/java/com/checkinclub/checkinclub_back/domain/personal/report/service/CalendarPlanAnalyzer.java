package com.checkinclub.checkinclub_back.domain.personal.report.service;

import com.checkinclub.checkinclub_back.domain.personal.action.entity.Action;
import com.checkinclub.checkinclub_back.domain.personal.action.enums.ActionStatus;
import com.checkinclub.checkinclub_back.domain.personal.action.repository.ActionRepository;
import com.checkinclub.checkinclub_back.domain.personal.calendar.enums.CalendarConnectionStatus;
import com.checkinclub.checkinclub_back.domain.personal.calendar.service.CalendarPersistenceService;
import com.checkinclub.checkinclub_back.domain.personal.calendar.service.CalendarScheduleService;
import com.checkinclub.checkinclub_back.domain.personal.goal.enums.GoalStatus;
import com.checkinclub.checkinclub_back.domain.personal.goal.repository.GoalRepository;
import com.checkinclub.checkinclub_back.domain.personal.report.entity.ReportContent;
import com.checkinclub.checkinclub_back.domain.personal.report.entity.ReportContent.*;
import com.checkinclub.checkinclub_back.global.exception.BusinessException;
import com.checkinclub.checkinclub_back.global.exception.ErrorCode;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.*;

/**
 * 캘린더 플랜의 숫자와 뼈대. 날마다 개인 일정이 얼마나 찼는지 재고,
 * 그날 할 만큼의 행동을 규칙으로 고른다. 문장은 ReportAiWriter 가 이 숫자를 읽고 다시 쓴다.
 */
@Component
@RequiredArgsConstructor
public class CalendarPlanAnalyzer {

    private static final String[] DAY = {"월", "화", "수", "목", "금", "토", "일"};
    private static final long ACTIVE_MINUTES = 16 * 60;
    private static final long NORMAL_MINUTES = 4 * 60;
    private static final long MIN_FREE_MINUTES = 30;
    private static final int MAX_ACTIONS = 3;

    private final CalendarScheduleService calendarScheduleService;
    private final CalendarPersistenceService persistenceService;
    private final GoalRepository goalRepository;
    private final ActionRepository actionRepository;

    @Transactional(readOnly = true)
    public ReportAnalyzer.Draft analyze(Long userId, LocalDate start, int days) {
        boolean connected = persistenceService.readCredentials(userId)
                .map(c -> c.status() != CalendarConnectionStatus.REVOKED)
                .orElse(false);
        if (!connected) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "구글 캘린더를 먼저 연결해 주세요.");
        }

        List<Action> actions = goalRepository.findByUserIdAndStatus(userId, GoalStatus.GOAL_ACTIVE).stream()
                .flatMap(g -> actionRepository.findByGoalIdAndStatus(g.getId(), ActionStatus.ACTIVE).stream())
                .sorted(Comparator.comparing((Action a) -> order(a)))
                .toList();

        List<PlanDay> planDays = new ArrayList<>();
        List<String> facts = new ArrayList<>();
        long totalBusy = 0;
        int heavyCount = 0;
        PlanDay best = null;
        long bestFree = -1;

        for (int i = 0; i < days; i++) {
            LocalDate date = start.plusDays(i);
            String day = DAY[date.getDayOfWeek().getValue() - 1];
            List<LocalTime[]> busy = calendarScheduleService.personalBusy(userId, date);
            long busyMinutes = busy.stream().mapToLong(w -> Duration.between(w[0], w[1]).toMinutes()).sum();
            totalBusy += busyMinutes;

            String level = busyMinutes >= CalendarScheduleService.HEAVY_MINUTES ? "빡빡"
                    : busyMinutes >= NORMAL_MINUTES ? "보통" : "여유";
            if (level.equals("빡빡")) heavyCount++;

            String freeWindow = longestFree(busy);
            List<String> picked = pick(actions, level);
            String focus = switch (level) {
                case "빡빡" -> "워밍업만";
                case "보통" -> "핵심 행동까지";
                default -> "전부 + 한 걸음 더";
            };
            PlanDay planDay = new PlanDay(date.toString(), day, (int) busyMinutes, level, freeWindow,
                    focus, picked, ruleTip(level, busyMinutes, freeWindow, picked));
            planDays.add(planDay);

            long free = ACTIVE_MINUTES - busyMinutes;
            if (free > bestFree) {
                bestFree = free;
                best = planDay;
            }
            facts.add(String.format("%s(%s요일): 개인 일정 %d시간 %d분, %s, 가장 긴 빈 시간 %s, 권장 강도 %s, 권장 행동 %s",
                    date, day, busyMinutes / 60, busyMinutes % 60, level,
                    busy.isEmpty() ? "하루 종일 비어 있음" : freeWindow == null ? "없음" : freeWindow, focus,
                    picked.isEmpty() ? "없음" : String.join(", ", picked)));
        }

        int busyPercent = (int) Math.round(totalBusy * 100.0 / (ACTIVE_MINUTES * days));
        String bestDay = best == null ? null : best.day();
        facts.add(0, String.format("다음 %d일 평균 바쁨 %d%%, 빡빡한 날 %d일, 가장 여유로운 날 %s요일",
                days, busyPercent, heavyCount, bestDay));
        if (actions.isEmpty()) facts.add("진행 중인 목표의 행동이 없음 — 새 목표를 권할 것");

        String name = busyPercent >= 50 ? "빡빡한 한 주" : busyPercent >= 25 ? "균형 잡힌 한 주" : "여유로운 한 주";
        List<String> traits = new ArrayList<>();
        traits.add("평균 바쁨 " + busyPercent + "%");
        traits.add("빡빡한 날 " + heavyCount + "일");
        if (bestDay != null) traits.add("가장 여유: " + bestDay + "요일");
        Persona persona = new Persona("CALENDAR_PLAN", name, "다음 " + days + "일 캘린더 플랜",
                ruleDescription(busyPercent, heavyCount, bestDay), traits);

        List<String> heavyDays = planDays.stream().filter(d -> d.level().equals("빡빡")).map(PlanDay::day).toList();
        Prescription prescription = new Prescription("바쁜 날은 줄이고 여유로운 날에 몰기",
                heavyDays.isEmpty() ? "이번 주는 매일 계획대로 가도 돼요." : String.join("·", heavyDays) + "요일엔 워밍업만 해요.",
                "", best == null || best.freeWindow() == null ? "" : best.freeWindow(), heavyDays);

        String headline = heavyCount == 0
                ? "이번 주는 계획대로 달리기 좋은 일정이에요"
                : String.format("%s요일이 이번 주 승부처예요", bestDay);
        List<String> missions = ruleMissions(heavyDays, bestDay, actions);
        String closing = "바쁜 날 쉬어 가는 것도 계획의 일부예요";

        ReportContent content = new ReportContent(
                true, false,
                new Stats(0, 0, 0, 0, busyPercent, null, 0, 0, days, 0, 0, 0, 0, 0),
                List.of(), List.of(), persona, headline,
                List.of(), List.of(), List.of(), "", prescription, missions, closing,
                null, null,
                new Plan(busyPercent, heavyCount, bestDay, planDays)
        );
        return new ReportAnalyzer.Draft(content, facts);
    }

    private static int order(Action a) {
        return a.getSequenceOrder() == null ? 99 : a.getSequenceOrder();
    }

    // 빡빡하면 첫 단계만, 보통이면 둘째 단계까지, 여유면 전부 — 하루에 보여 줄 건 세 개까지
    private static List<String> pick(List<Action> actions, String level) {
        int limit = switch (level) {
            case "빡빡" -> 1;
            case "보통" -> 2;
            default -> Integer.MAX_VALUE;
        };
        return actions.stream().filter(a -> order(a) <= limit).map(Action::getTitle).distinct().limit(MAX_ACTIONS).toList();
    }

    // 개인 일정이 없는 날은 하루 전체가 비어 있어 시간대를 짚어 줄 의미가 없다
    private static String longestFree(List<LocalTime[]> busy) {
        if (busy.isEmpty()) return null;
        return CalendarScheduleService.complement(busy).stream()
                .filter(w -> Duration.between(w[0], w[1]).toMinutes() >= MIN_FREE_MINUTES)
                .max(Comparator.comparingLong(w -> Duration.between(w[0], w[1]).toMinutes()))
                .map(w -> w[0] + "-" + w[1])
                .orElse(null);
    }

    private static String ruleTip(String level, long busyMinutes, String freeWindow, List<String> picked) {
        String first = picked.isEmpty() ? "가벼운 정리" : picked.get(0);
        return switch (level) {
            case "빡빡" -> String.format("일정이 %d시간이에요. %s 하나만 챙겨요", busyMinutes / 60, first);
            case "보통" -> freeWindow == null ? "틈날 때 핵심 행동만 해요" : freeWindow + "에 핵심 행동을 해요";
            default -> freeWindow == null ? "여유로운 날이에요. 전부 해 봐요" : freeWindow + "에 몰아서 끝내요";
        };
    }

    private static String ruleDescription(int busyPercent, int heavyCount, String bestDay) {
        if (heavyCount == 0) return String.format("다음 일주일 일정은 평균 %d%%만 차 있어요. 매일 계획대로 가기 좋아요.", busyPercent);
        return String.format("빡빡한 날이 %d일 있어요. 그날은 줄이고 %s요일에 몰아서 채워요.", heavyCount, bestDay);
    }

    private static List<String> ruleMissions(List<String> heavyDays, String bestDay, List<Action> actions) {
        List<String> missions = new ArrayList<>();
        if (!heavyDays.isEmpty()) missions.add(heavyDays.get(0) + "요일엔 워밍업 하나만 하기");
        if (bestDay != null) missions.add(bestDay + "요일에 할 일 전부 끝내기");
        missions.add(actions.isEmpty() ? "새 목표 하나 세우기" : actions.get(0).getTitle() + " 매일 이어가기");
        return missions.stream().limit(3).toList();
    }
}
